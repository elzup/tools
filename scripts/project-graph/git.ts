import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { History, LineRange } from './types.ts'

const execFileAsync = promisify(execFile)
const BLAME_BUFFER_BYTES = 64 * 1024 * 1024

type BlameLine = { commit: string; time: number }

export const git = (root: string, args: string[]) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

const parseLinePorcelain = (stdout: string): BlameLine[] => {
  const lines: BlameLine[] = []
  let commit = ''
  let time = 0
  for (const row of stdout.split('\n')) {
    if (/^[0-9a-f]{40} /.test(row)) commit = row.slice(0, 40)
    else if (row.startsWith('author-time ')) time = Number(row.slice(12))
    else if (row.startsWith('\t')) lines.push({ commit, time })
  }
  return lines
}

const blameFile = async (root: string, file: string): Promise<BlameLine[]> => {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['blame', '--line-porcelain', '--', file],
      { cwd: root, maxBuffer: BLAME_BUFFER_BYTES }
    )
    return parseLinePorcelain(stdout)
  } catch {
    // 未コミットの新規ファイルは blame できない。全行を「今」書かれたものとして扱う
    return []
  }
}

const mapPool = async <T, R>(
  items: T[],
  size: number,
  task: (item: T) => Promise<R>
): Promise<R[]> => {
  const results: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await task(items[index])
    }
  }
  await Promise.all(Array.from({ length: size }, worker))
  return results
}

const historyOf = (blame: BlameLine[], ranges: LineRange[], now: number) => {
  const picked = ranges.flatMap(([s, e]) => blame.slice(s - 1, e))
  if (picked.length === 0) return { born: now, modified: now, commits: 0 }
  const times = picked.map((line) => line.time)
  return {
    born: Math.min(...times),
    modified: Math.max(...times),
    commits: new Set(picked.map((line) => line.commit)).size,
  }
}

// 関数の行範囲ごとに、残っている行の最古・最新のコミット時刻と、何コミットの手が入っているかを数える
export const collectHistory = async (
  root: string,
  units: Array<{ id: string; file: string; ranges: LineRange[] }>
): Promise<Map<string, History>> => {
  const files = [...new Set(units.map((unit) => unit.file))]
  const blameConcurrency = 8
  const blames = await mapPool(files, blameConcurrency, (file) =>
    blameFile(root, file)
  )
  const byFile = new Map(files.map((file, i) => [file, blames[i]]))
  const now = Math.floor(Date.now() / 1000)
  return new Map(
    units.map((unit) => [
      unit.id,
      historyOf(byFile.get(unit.file) ?? [], unit.ranges, now),
    ])
  )
}

// 比較元の ref のソースを一時ディレクトリへ展開する (作業ツリーには触らない)
export const checkoutRef = (root: string, ref: string, srcDir: string) => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'project-graph-'))
  const tarPath = path.join(dest, 'src.tar')
  const hasTsconfig = (() => {
    try {
      git(root, ['cat-file', '-e', `${ref}:tsconfig.json`])
      return true
    } catch {
      return false
    }
  })()
  const paths = hasTsconfig ? ['tsconfig.json', srcDir] : [srcDir]
  git(root, ['archive', '--format=tar', '-o', tarPath, ref, '--', ...paths])
  execFileSync('tar', ['-xf', tarPath, '-C', dest])
  fs.rmSync(tarPath)
  return dest
}

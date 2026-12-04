// 関数をノード、呼び出し・参照を辺にしたグラフを JSON に書き出す。
// public/proto/project-visualize.html がこれを読んで描く。
//
//   node scripts/project-graph/main.ts --base HEAD~10
//   node scripts/project-graph/main.ts --root ../other-repo --out /tmp/other.json
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { diffExtractions, type EdgeStatus, type FnDiff } from './diff.ts'
import { extract } from './extract.ts'
import { checkoutRef, collectHistory, git } from './git.ts'
import type { ChangeStatus, Effect, FnInfo, FnKind, History } from './types.ts'

type OutputFn = {
  name: string
  file: number
  kind: FnKind
  line: number
  endLine: number
  loc: number
  cx: number
  params: number
  exported: boolean
  recursive: boolean
  effects: Effect[]
  tested: boolean
  born: number
  modified: number
  commits: number
  status: ChangeStatus
  from?: string
}

// [from, to, kind (0: call / 1: ref), 回数, status (0: same / 1: added / 2: removed)]
type OutputEdge = [number, number, 0 | 1, number, 0 | 1 | 2]

const EDGE_STATUS_CODE: Record<EdgeStatus, 0 | 1 | 2> = {
  same: 0,
  added: 1,
  removed: 2,
}

const { values } = parseArgs({
  options: {
    root: { type: 'string', default: '.' },
    src: { type: 'string', default: 'src' },
    base: { type: 'string' },
    out: {
      type: 'string',
      default: 'public/proto/project-visualize/graph.json',
    },
  },
})

const root = path.resolve(values.root)
const srcDir = values.src

const repoName = () => {
  try {
    return path.basename(git(root, ['remote', 'get-url', 'origin']), '.git')
  } catch {
    return path.basename(root)
  }
}

const headLabel = () => {
  const short = git(root, ['rev-parse', '--short', 'HEAD'])
  const dirty = git(root, ['status', '--porcelain', '--', srcDir]) !== ''
  return dirty ? `${short}+dirty` : short
}

const diffAgainst = (ref: string, head: ReturnType<typeof extract>) => {
  const baseRoot = checkoutRef(root, ref, srcDir)
  try {
    return diffExtractions(extract(baseRoot, srcDir), head)
  } finally {
    fs.rmSync(baseRoot, { recursive: true, force: true })
  }
}

const buildOutput = (
  head: ReturnType<typeof extract>,
  history: Map<string, History>,
  diff: FnDiff | undefined
) => {
  const all: Array<{ fn: FnInfo; status: ChangeStatus }> = [
    ...head.functions.map((fn) => ({
      fn,
      status: diff?.status.get(fn.id) ?? ('same' as const),
    })),
    ...(diff?.removed ?? []).map((fn) => ({ fn, status: 'removed' as const })),
  ]
  const files = [...new Set(all.map(({ fn }) => fn.file))].sort()
  const fileIndex = new Map(files.map((file, i) => [file, i]))
  const fnIndex = new Map(all.map(({ fn }, i) => [fn.id, i]))
  const noHistory: History = { born: 0, modified: 0, commits: 0 }

  const fns: OutputFn[] = all.map(({ fn, status }) => {
    const { born, modified, commits } = history.get(fn.id) ?? noHistory
    const from = diff?.movedFrom.get(fn.id)
    return {
      name: fn.name,
      file: fileIndex.get(fn.file) ?? -1,
      kind: fn.kind,
      line: fn.line,
      endLine: fn.endLine,
      loc: fn.loc,
      cx: fn.complexity,
      params: fn.params,
      exported: fn.exported,
      recursive: fn.recursive,
      effects: fn.effects,
      tested: head.tested.has(fn.id),
      born,
      modified,
      commits,
      status,
      ...(from ? { from } : {}),
    }
  })

  const sourceEdges =
    diff?.edges ?? head.edges.map((e) => ({ ...e, status: 'same' as const }))
  const edges: OutputEdge[] = sourceEdges.flatMap((edge) => {
    const from = fnIndex.get(edge.from)
    const to = fnIndex.get(edge.to)
    if (from === undefined || to === undefined) return []
    const kind = edge.kind === 'call' ? 0 : 1
    return [[from, to, kind, edge.count, EDGE_STATUS_CODE[edge.status]]]
  })

  return {
    version: 1,
    repo: repoName(),
    head: headLabel(),
    base: values.base ? git(root, ['rev-parse', '--short', values.base]) : null,
    srcDir,
    files,
    fns,
    edges,
  }
}

const head = extract(root, srcDir)
const history = await collectHistory(root, head.functions)
const diff = values.base ? diffAgainst(values.base, head) : undefined
const output = buildOutput(head, history, diff)

fs.writeFileSync(values.out, JSON.stringify(output))
const changed = output.fns.filter((fn) => fn.status !== 'same').length
console.log(
  `${values.out}: ${output.fns.length} fns / ${output.edges.length} edges / ${changed} changed (${output.base ?? 'no base'}..${output.head})`
)

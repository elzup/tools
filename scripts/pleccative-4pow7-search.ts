// 可換な 4x4 掛け算表で {+, -} の実数乗法を固定した 4^7 = 16,384 通りを総当たり評価する。
// 使い方: node scripts/pleccative-4pow7-search.ts                  (全体の分布)
//         node scripts/pleccative-4pow7-search.ts --groups         (群 V4, C4 の表を表示)
//         node scripts/pleccative-4pow7-search.ts --quasigroups    (準群 4 通りを表示)
//         node scripts/pleccative-4pow7-search.ts --max-violations 2 (結合律違反が 2 以下の表を表示)
const SYMS = ['+', '-', '|', '~'] as const
const TOTAL = 4 ** 7
const FREE_CELLS: readonly (readonly [number, number])[] = [
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 2],
  [2, 3],
  [3, 3],
]

const decode = (code: number): Uint8Array => {
  const g = new Uint8Array(16)
  g[0] = 0
  g[1] = 1
  g[4] = 1
  g[5] = 0
  let m = code
  for (const [i, j] of FREE_CELLS) {
    const v = m & 3
    g[i * 4 + j] = v
    g[j * 4 + i] = v
    m >>= 2
  }
  return g
}

const countAssocViolations = (g: Uint8Array): number => {
  let v = 0
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++)
      for (let c = 0; c < 4; c++)
        if (g[g[a * 4 + b] * 4 + c] !== g[a * 4 + g[b * 4 + c]]) v++
  return v
}

const findIdentity = (g: Uint8Array): number => {
  for (let e = 0; e < 4; e++) {
    if ([0, 1, 2, 3].every((a) => g[e * 4 + a] === a && g[a * 4 + e] === a))
      return e
  }
  return -1
}

const groupKind = (g: Uint8Array, e: number): 'V4' | 'C4' | null => {
  if (e < 0) return null
  const allInv = [0, 1, 2, 3].every((a) =>
    [0, 1, 2, 3].some((b) => g[a * 4 + b] === e && g[b * 4 + a] === e)
  )
  if (!allInv) return null
  const hasOrder4 = [0, 1, 2, 3].some((a) => {
    const a2 = g[a * 4 + a]
    return a2 !== e && g[a2 * 4 + a2] === e
  })
  return hasOrder4 ? 'C4' : 'V4'
}

const isQuasigroup = (g: Uint8Array): boolean => {
  for (let i = 0; i < 4; i++) {
    let row = 0
    let col = 0
    for (let j = 0; j < 4; j++) {
      row |= 1 << g[i * 4 + j]
      col |= 1 << g[j * 4 + i]
    }
    if (row !== 15 || col !== 15) return false
  }
  return true
}

const mdSym = (i: number): string => (SYMS[i] === '|' ? '\\|' : SYMS[i])

const toGridText = (g: Uint8Array): string =>
  [0, 1, 2, 3]
    .map(
      (i) =>
        `| ${mdSym(i)} | ${[0, 1, 2, 3].map((j) => mdSym(g[i * 4 + j])).join(' | ')} |`
    )
    .join('\n')

const args = process.argv.slice(2)
const maxArg = args.indexOf('--max-violations')
const maxViol = maxArg >= 0 ? Number(args[maxArg + 1]) : 0
const showGroups = args.includes('--groups')
const showQuasigroups = args.includes('--quasigroups')
const listMode = showGroups || showQuasigroups || maxArg >= 0

let assoc = 0
let monoid = 0
let groups = 0
let quasigroups = 0
let shown = 0
const LIMIT = 20

for (let code = 0; code < TOTAL; code++) {
  const g = decode(code)
  const viol = countAssocViolations(g)
  if (viol === 0) assoc++
  const e = findIdentity(g)
  if (viol === 0 && e >= 0) monoid++
  const grp = viol === 0 ? groupKind(g, e) : null
  if (grp !== null) groups++
  const quasi = isQuasigroup(g)
  if (quasi) quasigroups++

  const hit =
    (showGroups && grp !== null) ||
    (showQuasigroups && quasi) ||
    (maxArg >= 0 && viol <= maxViol)
  if (hit && shown < LIMIT) {
    shown++
    console.log(
      `#${code} viol=${viol} group=${grp ?? '-'} quasi=${quasi}\n| × | + | - | \\| | ~ |\n|---|---|---|---|---|\n${toGridText(g)}\n`
    )
  }
}

console.log(
  JSON.stringify({
    total: TOTAL,
    associative: assoc,
    monoid,
    groups,
    quasigroups,
  })
)
if (listMode && shown === LIMIT) console.log(`(先頭 ${LIMIT} 件を表示)`)

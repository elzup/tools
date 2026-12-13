import { evaluateTable } from './evaluate'
import { SYMS_BY_SIZE, isSymmetric } from './grid'
import { type FlowNodeId, type FlowNodeStats, getFlowNodes } from './flowNodes'
import {
  FREE_CELLS_4POW7,
  type SpaceEntry,
  encode4Pow7,
  getSpace4Pow7Entries,
} from './space4pow7'
import type { CellVal, Grid, Sym, TableMetrics, TableSize } from './types'

export type { FlowNodeId, FlowNodeStats } from './flowNodes'

export type CellMove = {
  cellIndex: number
  row: number
  col: number
  cellLabel: string
  from: Sym
  to: Sym
  nextCode: number
  metrics: TableMetrics
  deltaViolations: number
  gained: readonly string[]
  lost: readonly string[]
}

export type RouteTargetKind =
  | 'powerAssoc'
  | 'semigroup'
  | 'monoid'
  | 'quasigroup'
  | 'group'

export type RouteStep = {
  move: CellMove
  code: number
}

export type RouteOption = {
  kind: RouteTargetKind
  label: string
  possible: boolean
  impossibleReason: string | null
  reached: boolean
  distance: number
  targetCode: number | null
  targetLabel: string | null
  steps: readonly RouteStep[]
  pathViolationSum: number
}

export type TransitionAnalysis = {
  size: TableSize
  code: number | null
  outsideReason: string | null
  currentMetrics: TableMetrics
  nodes: readonly FlowNodeStats[]
  activeNodeIds: readonly FlowNodeId[]
  moves: readonly CellMove[]
  routes: readonly RouteOption[]
}

type SpaceConfig = {
  size: TableSize
  freeCells: readonly (readonly [number, number])[]
  syms: readonly Sym[]
  encode: (grid: Grid) => number | null
  getEntries: () => readonly SpaceEntry[]
}

const FREE_CELLS_3POW3: readonly (readonly [number, number])[] = [
  [0, 2],
  [1, 2],
  [2, 2],
]

const decode3Pow3 = (code: number): Grid => {
  const g: CellVal[][] = [
    ['+', '-', '+'],
    ['-', '+', '+'],
    ['+', '+', '+'],
  ]
  let m = code
  for (const [i, j] of FREE_CELLS_3POW3) {
    const sym = SYMS_BY_SIZE[3][m % 3]
    g[i][j] = sym
    g[j][i] = sym
    m = Math.floor(m / 3)
  }
  return g
}

const encode3Pow3 = (grid: Grid): number | null => {
  if (grid.length !== 3 || grid.some((r) => r.length !== 3)) return null
  if (
    grid[0][0] !== '+' ||
    grid[0][1] !== '-' ||
    grid[1][0] !== '-' ||
    grid[1][1] !== '+'
  ) {
    return null
  }
  let code = 0
  for (let k = FREE_CELLS_3POW3.length - 1; k >= 0; k--) {
    const [i, j] = FREE_CELLS_3POW3[k]
    const v = grid[i][j]
    if (v === null || v !== grid[j][i]) return null
    code = code * 3 + SYMS_BY_SIZE[3].indexOf(v)
  }
  return code
}

let cached3Entries: readonly SpaceEntry[] | null = null
const getSpace3Pow3Entries = (): readonly SpaceEntry[] => {
  if (cached3Entries) return cached3Entries
  cached3Entries = Array.from({ length: 27 }, (_, code) => {
    const grid = decode3Pow3(code)
    return { code, grid, metrics: evaluateTable(grid, 3) }
  })
  return cached3Entries
}

const SPACE_CONFIG: Record<TableSize, SpaceConfig> = {
  3: {
    size: 3,
    freeCells: FREE_CELLS_3POW3,
    syms: SYMS_BY_SIZE[3],
    encode: encode3Pow3,
    getEntries: getSpace3Pow3Entries,
  },
  4: {
    size: 4,
    freeCells: FREE_CELLS_4POW7,
    syms: SYMS_BY_SIZE[4],
    encode: encode4Pow7,
    getEntries: getSpace4Pow7Entries,
  },
}

const getDigit = (code: number, k: number, base: number): number =>
  Math.floor(code / base ** k) % base

const setDigit = (
  code: number,
  k: number,
  base: number,
  value: number
): number => code + (value - getDigit(code, k, base)) * base ** k

const hammingDistance = (
  a: number,
  b: number,
  cellCount: number,
  base: number
): number => {
  let d = 0
  for (let k = 0; k < cellCount; k++) {
    if (getDigit(a, k, base) !== getDigit(b, k, base)) d += 1
  }
  return d
}

const ROUTE_DEFS: readonly {
  kind: RouteTargetKind
  label: string
  test: (m: TableMetrics) => boolean
}[] = [
  { kind: 'group', label: '群', test: (m) => m.groupKind !== null },
  {
    kind: 'monoid',
    label: 'モノイド',
    test: (m) => m.isAssociative && m.identity !== null,
  },
  { kind: 'quasigroup', label: '準群', test: (m) => m.isQuasigroup },
  { kind: 'semigroup', label: '半群（結合的）', test: (m) => m.isAssociative },
  {
    kind: 'powerAssoc',
    label: '冪結合的',
    test: (m) => m.isPowerAssociative === true,
  },
]

const MAX_ROUTE_CANDIDATES = 24

const describeTarget = (code: number, m: TableMetrics): string => {
  if (m.groupKind) return `${m.groupKind} (#${code})`
  if (m.isQuasigroup) return `準群 #${code}`
  if (m.isAssociative && m.identity !== null) return `モノイド #${code}`
  if (m.isAssociative) return `半群 #${code}`
  return `#${code}`
}

const detectFlags = (
  m: TableMetrics
): readonly [boolean, boolean, boolean, boolean, boolean] => [
  m.isPowerAssociative === true,
  m.isAssociative,
  m.identity !== null,
  m.isQuasigroup,
  m.groupKind !== null,
]

const FLAG_LABELS = ['冪結合', '結合律', '単位元', '準群', '群'] as const

const diffFlags = (
  prev: TableMetrics,
  next: TableMetrics
): { gained: readonly string[]; lost: readonly string[] } => {
  const a = detectFlags(prev)
  const b = detectFlags(next)
  return {
    gained: FLAG_LABELS.filter((_, i) => !a[i] && b[i]),
    lost: FLAG_LABELS.filter((_, i) => a[i] && !b[i]),
  }
}

const buildMove = (
  cfg: SpaceConfig,
  entries: readonly SpaceEntry[],
  code: number,
  cellIndex: number,
  toIndex: number
): CellMove => {
  const base = cfg.syms.length
  const [row, col] = cfg.freeCells[cellIndex]
  const fromIndex = getDigit(code, cellIndex, base)
  const nextCode = setDigit(code, cellIndex, base, toIndex)
  const prevM = entries[code].metrics
  const nextM = entries[nextCode].metrics
  const { gained, lost } = diffFlags(prevM, nextM)
  return {
    cellIndex,
    row,
    col,
    cellLabel: `${cfg.syms[row]}*${cfg.syms[col]}`,
    from: cfg.syms[fromIndex],
    to: cfg.syms[toIndex],
    nextCode,
    metrics: nextM,
    deltaViolations: nextM.assocViolations - prevM.assocViolations,
    gained,
    lost,
  }
}

export const getCellMoves = (
  size: TableSize,
  code: number
): readonly CellMove[] => {
  const cfg = SPACE_CONFIG[size]
  const entries = cfg.getEntries()
  const base = cfg.syms.length
  const moves: CellMove[] = []
  for (let k = 0; k < cfg.freeCells.length; k++) {
    const cur = getDigit(code, k, base)
    for (let v = 0; v < base; v++) {
      if (v !== cur) moves.push(buildMove(cfg, entries, code, k, v))
    }
  }
  return moves
}

const stepScore = (m: TableMetrics): number => {
  const paBonus = m.isPowerAssociative ? 0.5 : 0
  const idBonus = m.identity !== null ? 0.25 : 0
  return m.assocViolations - paBonus - idBonus
}

const buildPathToTarget = (
  cfg: SpaceConfig,
  entries: readonly SpaceEntry[],
  startCode: number,
  targetCode: number
): readonly RouteStep[] => {
  const base = cfg.syms.length
  let cur = startCode
  const remaining: number[] = []
  for (let k = 0; k < cfg.freeCells.length; k++) {
    if (getDigit(cur, k, base) !== getDigit(targetCode, k, base)) {
      remaining.push(k)
    }
  }
  const steps: RouteStep[] = []
  while (remaining.length > 0) {
    let bestPos = 0
    let bestMove = buildMove(
      cfg,
      entries,
      cur,
      remaining[0],
      getDigit(targetCode, remaining[0], base)
    )
    for (let i = 1; i < remaining.length; i++) {
      const k = remaining[i]
      const cand = buildMove(
        cfg,
        entries,
        cur,
        k,
        getDigit(targetCode, k, base)
      )
      if (stepScore(cand.metrics) < stepScore(bestMove.metrics)) {
        bestPos = i
        bestMove = cand
      }
    }
    steps.push({ move: bestMove, code: bestMove.nextCode })
    cur = bestMove.nextCode
    remaining.splice(bestPos, 1)
  }
  return steps
}

export const findBestRoute = (
  size: TableSize,
  code: number,
  kind: RouteTargetKind
): RouteOption => {
  const cfg = SPACE_CONFIG[size]
  const entries = cfg.getEntries()
  const def = ROUTE_DEFS.find((d) => d.kind === kind)
  if (!def) throw new Error(`unknown route kind: ${kind}`)
  const base = cfg.syms.length
  if (def.test(entries[code].metrics)) {
    return {
      kind,
      label: def.label,
      possible: true,
      impossibleReason: null,
      reached: true,
      distance: 0,
      targetCode: code,
      targetLabel: describeTarget(code, entries[code].metrics),
      steps: [],
      pathViolationSum: 0,
    }
  }

  for (let dist = 1; dist <= cfg.freeCells.length; dist++) {
    let bestTarget: SpaceEntry | null = null
    let bestSteps: readonly RouteStep[] = []
    let bestSum = Number.POSITIVE_INFINITY
    let candidates = 0
    for (const entry of entries) {
      if (!def.test(entry.metrics)) continue
      const d = hammingDistance(code, entry.code, cfg.freeCells.length, base)
      if (d !== dist) continue
      candidates += 1
      const steps = buildPathToTarget(cfg, entries, code, entry.code)
      const sum = steps.reduce(
        (s, st) => s + st.move.metrics.assocViolations,
        0
      )
      const isBetter =
        sum < bestSum ||
        (sum === bestSum && bestTarget !== null && entry.code < bestTarget.code)
      if (isBetter) {
        bestTarget = entry
        bestSteps = steps
        bestSum = sum
      }
      if (candidates >= MAX_ROUTE_CANDIDATES) break
    }
    if (bestTarget) {
      return {
        kind,
        label: def.label,
        possible: true,
        impossibleReason: null,
        reached: false,
        distance: dist,
        targetCode: bestTarget.code,
        targetLabel: describeTarget(bestTarget.code, bestTarget.metrics),
        steps: bestSteps,
        pathViolationSum: bestSum,
      }
    }
  }
  return {
    kind,
    label: def.label,
    possible: false,
    impossibleReason: explainImpossible(size, kind),
    reached: false,
    distance: 0,
    targetCode: null,
    targetLabel: null,
    steps: [],
    pathViolationSum: 0,
  }
}

const explainImpossible = (size: TableSize, kind: RouteTargetKind): string => {
  if (size === 3 && (kind === 'group' || kind === 'quasigroup')) {
    return '- * - = + を固定すると位数2の元 - が生じるため、3元の群 C3 やラテン方格（準群）は存在しません'
  }
  return 'この条件を満たす表は、実数乗法を固定した対称な表の中には存在しません'
}

const getOutsideReason = (grid: Grid, code: number | null): string | null => {
  if (code !== null) return null
  if (!isSymmetric(grid)) return '非対称（非可換）なため'
  if (grid.flat().includes(null)) return '未定義セル (?) を含むため'
  const fixedOk =
    grid[0][0] === '+' &&
    grid[0][1] === '-' &&
    grid[1][0] === '-' &&
    grid[1][1] === '+'
  if (!fixedOk) return '{+, -} の実数乗法が固定されていないため'
  return '記号の範囲が空間の定義と異なるため'
}

export const encodeInSpace = (size: TableSize, grid: Grid): number | null =>
  SPACE_CONFIG[size].encode(grid)

export const analyzeTransitions = (
  grid: Grid,
  size: TableSize
): TransitionAnalysis => {
  const cfg = SPACE_CONFIG[size]
  const entries = cfg.getEntries()
  const code = cfg.encode(grid)
  const currentMetrics =
    code !== null ? entries[code].metrics : evaluateTable(grid, size)
  const nodes = getFlowNodes(entries, currentMetrics)
  return {
    size,
    code,
    outsideReason: getOutsideReason(grid, code),
    currentMetrics,
    nodes,
    activeNodeIds: nodes.filter((n) => n.matchesCurrent).map((n) => n.id),
    moves: code === null ? [] : getCellMoves(size, code),
    routes:
      code === null
        ? []
        : ROUTE_DEFS.map((d) => findBestRoute(size, code, d.kind)),
  }
}

import { evaluateTable } from './evaluate'
import type { CellVal, Grid, TableMetrics } from './types'

export const SPACE_4POW7_SIZE = 4 ** 7 // 16384
export const FREE_CELLS_4POW7: readonly (readonly [number, number])[] = [
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 2],
  [2, 3],
  [3, 3],
]

const CHARS = ['+', '-', '|', '~'] as const

export const decode4Pow7 = (code: number): Grid => {
  const g: CellVal[][] = [
    ['+', '-', '+', '+'],
    ['-', '+', '+', '+'],
    ['+', '+', '+', '+'],
    ['+', '+', '+', '+'],
  ]
  let m = code
  for (const [i, j] of FREE_CELLS_4POW7) {
    const sym = CHARS[m & 3]
    g[i][j] = sym
    g[j][i] = sym
    m >>= 2
  }
  return g
}

export const encode4Pow7 = (grid: Grid): number | null => {
  if (grid.length !== 4 || grid.some((r) => r.length !== 4)) return null
  if (
    grid[0][0] !== '+' ||
    grid[0][1] !== '-' ||
    grid[1][0] !== '-' ||
    grid[1][1] !== '+'
  ) {
    return null
  }
  let code = 0
  for (let k = FREE_CELLS_4POW7.length - 1; k >= 0; k--) {
    const [i, j] = FREE_CELLS_4POW7[k]
    const v = grid[i][j]
    if (v === null || v !== grid[j][i]) return null
    code = (code << 2) | CHARS.indexOf(v)
  }
  return code
}

export type SpaceFilter = {
  /** 結合律の違反トリプル数の上限 (0 = 結合的のみ, 64 = すべて) */
  maxViolations: number
  kind: 'all' | 'semigroup' | 'monoid' | 'group'
  requireIdentity: boolean
  requirePowerAssoc: boolean
  requireQuasigroup: boolean
  requireAllSyms: boolean
}

export const DEFAULT_SPACE_FILTER: SpaceFilter = {
  maxViolations: 0,
  kind: 'all',
  requireIdentity: false,
  requirePowerAssoc: false,
  requireQuasigroup: false,
  requireAllSyms: false,
}

export type SpaceOverview = {
  total: number
  associative: number
  monoid: number
  group: number
  v4: number
  c4: number
  powerAssociative: number
  quasigroup: number
  nonAssocQuasigroup: number
  hasIdentity: number
  maxViolations: number
  violationHistogram: readonly { violations: number; count: number }[]
}

export type SpaceEntry = {
  code: number
  grid: Grid
  metrics: TableMetrics
}

export type SpaceScanResult = {
  overview: SpaceOverview
  matchedCount: number
  entries: readonly SpaceEntry[]
}

const matchesFilter = (
  m: TableMetrics,
  grid: Grid,
  filter: SpaceFilter
): boolean => {
  if (m.assocViolations > filter.maxViolations) return false
  if (filter.kind === 'group' && m.groupKind === null) return false
  if (filter.kind === 'monoid' && !(m.isAssociative && m.identity !== null))
    return false
  if (filter.kind === 'semigroup' && !m.isAssociative) return false
  if (filter.requireIdentity && m.identity === null) return false
  if (filter.requirePowerAssoc && m.isPowerAssociative !== true) return false
  if (filter.requireQuasigroup && !m.isQuasigroup) return false
  if (filter.requireAllSyms && !grid.flat().includes('|')) return false
  return true
}

let cachedEntries: readonly SpaceEntry[] | null = null
let cachedOverview: SpaceOverview | null = null

export const getSpace4Pow7Entries = (): readonly SpaceEntry[] => {
  if (cachedEntries) return cachedEntries
  cachedEntries = Array.from({ length: SPACE_4POW7_SIZE }, (_, code) => {
    const grid = decode4Pow7(code)
    return { code, grid, metrics: evaluateTable(grid, 4) }
  })
  return cachedEntries
}

export const getSpace4Pow7Overview = (): SpaceOverview => {
  if (cachedOverview) return cachedOverview
  const hist = new Map<number, number>()
  let associative = 0
  let monoid = 0
  let group = 0
  let v4 = 0
  let c4 = 0
  let powerAssociative = 0
  let quasigroup = 0
  let nonAssocQuasigroup = 0
  let hasIdentity = 0
  let maxViolations = 0

  for (const { metrics: m } of getSpace4Pow7Entries()) {
    hist.set(m.assocViolations, (hist.get(m.assocViolations) ?? 0) + 1)
    if (m.assocViolations > maxViolations) maxViolations = m.assocViolations
    if (m.isAssociative) associative += 1
    if (m.identity !== null) hasIdentity += 1
    if (m.isAssociative && m.identity !== null) monoid += 1
    if (m.groupKind === 'V4') {
      group += 1
      v4 += 1
    } else if (m.groupKind === 'C4') {
      group += 1
      c4 += 1
    }
    if (m.isPowerAssociative) powerAssociative += 1
    if (m.isQuasigroup) {
      quasigroup += 1
      if (!m.isAssociative) nonAssocQuasigroup += 1
    }
  }

  cachedOverview = {
    total: SPACE_4POW7_SIZE,
    associative,
    monoid,
    group,
    v4,
    c4,
    powerAssociative,
    quasigroup,
    nonAssocQuasigroup,
    hasIdentity,
    maxViolations,
    violationHistogram: [...hist.entries()]
      .sort(([a], [b]) => a - b)
      .map(([violations, count]) => ({ violations, count })),
  }
  return cachedOverview
}

export const scan4Pow7 = (filter: SpaceFilter, limit = 60): SpaceScanResult => {
  const overview = getSpace4Pow7Overview()
  const entries: SpaceEntry[] = []
  let matchedCount = 0
  for (const entry of getSpace4Pow7Entries()) {
    if (!matchesFilter(entry.metrics, entry.grid, filter)) continue
    matchedCount += 1
    if (entries.length < limit) entries.push(entry)
  }
  return { overview, matchedCount, entries }
}

import type { CellVal, Grid, Sym, TableSize } from './types'

export const SYMS_BY_SIZE: Record<TableSize, readonly Sym[]> = {
  3: ['+', '-', '|'],
  4: ['+', '-', '|', '~'],
}

export const ALL_SYMS: readonly Sym[] = ['+', '-', '|', '~']

export const EMPTY_GRIDS: Record<TableSize, Grid> = {
  3: [
    ['+', '-', null],
    ['-', '+', null],
    [null, null, null],
  ],
  4: [
    ['+', '-', '+', '-'],
    ['-', '+', '+', '-'],
    ['+', '+', null, null],
    ['-', '-', null, null],
  ],
}

export const isFixedCell = (size: TableSize, i: number, j: number): boolean =>
  size === 3 ? i < 2 && j < 2 : i < 2 || j < 2

export const canEditCell = (
  size: TableSize,
  i: number,
  j: number,
  unlockFixed: boolean
): boolean => unlockFixed || !isFixedCell(size, i, j)

export const nextValue = (
  current: CellVal,
  size: TableSize,
  step = 1
): CellVal => {
  const order: readonly CellVal[] =
    size === 3 ? [null, '+', '-', '|'] : [null, '+', '-', '|', '~']
  const idx = order.indexOf(current)
  return order[(idx + step + order.length) % order.length]
}

export const applyEdit = (
  grid: Grid,
  i: number,
  j: number,
  val: CellVal,
  symmetric: boolean
): Grid =>
  grid.map((row, r) =>
    row.map((cell, c) => {
      if (r === i && c === j) return val
      if (symmetric && r === j && c === i) return val
      return cell
    })
  )

export const clearEditable = (size: TableSize, grid: Grid): Grid =>
  grid.map((row, r) =>
    row.map((cell, c) => (isFixedCell(size, r, c) ? cell : null))
  )

export const mergeSharedCells = (source: Grid, target: Grid): Grid =>
  target.map((row, r) =>
    row.map((cell, c) =>
      r < source.length && c < source.length ? source[r][c] : cell
    )
  )

export const isSymmetric = (grid: Grid): boolean =>
  grid.every((row, i) => row.every((val, j) => val === grid[j][i]))

export const sameTable = (a: Grid, b: Grid): boolean =>
  a.length === b.length &&
  a.every((row, i) => row.every((val, j) => val === b[i][j]))

const mdSym = (sym: Sym): string => (sym === '|' ? '\\|' : sym)

export const renderMarkdown = (grid: Grid, size: TableSize): string => {
  const syms = SYMS_BY_SIZE[size]
  const header = `| × | ${syms.map(mdSym).join(' | ')} |`
  const sep = `|${'---|'.repeat(size + 1)}`
  const rows = grid.map(
    (row, i) =>
      `| ${mdSym(syms[i])} | ${row.map((c) => (c === null ? '?' : mdSym(c))).join(' | ')} |`
  )
  return [header, sep, ...rows].join('\n')
}

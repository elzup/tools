export type Sym = '+' | '-' | '|' | '~'
export type CellVal = Sym | null
export type Grid = readonly (readonly CellVal[])[]
export type TableSize = 3 | 4

export type GroupKind = 'C3' | 'V4' | 'C4'

export type TableMetrics = {
  size: TableSize
  isCommutative: boolean
  firstCommCounterexample: string | null
  /** 定義済みの積だけで判定した非結合トリプルの数 */
  assocViolations: number
  /** 3つの積がすべて定義済みだったトリプル数 (3x3: 最大27, 4x4: 最大64) */
  definedTriples: number
  isAssociative: boolean
  firstAssocCounterexample: string | null
  /** 各元の累乗が括弧の付け方によらず一意か (未定義セルがある場合は null) */
  isPowerAssociative: boolean | null
  identity: Sym | null
  inverses: Partial<Record<Sym, Sym | null>>
  idempotents: Sym[]
  absorbing: Sym[]
  undefinedCount: number
  /** 全行・全列に全記号が1回ずつ現れる (可換なら可換準群 = 割り算可能) */
  isQuasigroup: boolean
  groupKind: GroupKind | null
}

export type SavedTable = {
  id: string
  name: string
  size: TableSize
  grid: Grid
  symmetric: boolean
  unlockFixed: boolean
  savedAt: string
  note?: string
}

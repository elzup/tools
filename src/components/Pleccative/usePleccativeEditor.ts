import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  EMPTY_GRIDS,
  applyEdit,
  canEditCell,
  clearEditable,
  mergeSharedCells,
  nextValue,
} from '../../lib/pleccative/grid'
import {
  SAVED_STORAGE_KEY,
  parseSavedTables,
  upsertSavedTable,
} from '../../lib/pleccative/storage'
import type {
  CellVal,
  Grid,
  SavedTable,
  Sym,
  TableSize,
} from '../../lib/pleccative/types'

export type Brush = CellVal | 'cycle'

type StoredDraft = {
  size: TableSize
  grids: Record<TableSize, Grid>
  symmetric: boolean
  unlockFixed: boolean
}

const DRAFT_KEY = 'pleccative-editor-draft-v1'

const parseGrid = (value: unknown, size: TableSize): Grid | null => {
  if (!Array.isArray(value) || value.length !== size) return null
  const allowed = ['+', '-', '|', '~']
  const rows: CellVal[][] = []
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== size) return null
    if (
      !row.every(
        (v) => v === null || (typeof v === 'string' && allowed.includes(v))
      )
    ) {
      return null
    }
    if (size === 3 && row.includes('~')) return null
    rows.push([...row] as CellVal[])
  }
  return rows
}

const loadDraft = (): StoredDraft | null => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const rec = JSON.parse(raw) as Record<string, unknown>
    const size: TableSize = rec.size === 3 ? 3 : 4
    if (typeof rec.grids !== 'object' || rec.grids === null) return null
    const g = rec.grids as Record<string, unknown>
    const g3 = parseGrid(g['3'], 3)
    const g4 = parseGrid(g['4'], 4)
    if (!g3 || !g4) return null
    return {
      size,
      grids: { 3: g3, 4: g4 },
      symmetric: rec.symmetric !== false,
      unlockFixed: rec.unlockFixed === true,
    }
  } catch {
    return null
  }
}

export const usePleccativeEditor = () => {
  const [size, setSize] = useState<TableSize>(4)
  const [grids, setGrids] = useState<Record<TableSize, Grid>>({
    3: EMPTY_GRIDS[3],
    4: EMPTY_GRIDS[4],
  })
  const [symmetric, setSymmetric] = useState(true)
  const [unlockFixed, setUnlockFixed] = useState(false)
  const [brush, setBrush] = useState<Brush>('cycle')
  const [savedTables, setSavedTables] = useState<SavedTable[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const draft = loadDraft()
    if (draft) {
      setSize(draft.size)
      setGrids(draft.grids)
      setSymmetric(draft.symmetric)
      setUnlockFixed(draft.unlockFixed)
    }
    try {
      setSavedTables(parseSavedTables(localStorage.getItem(SAVED_STORAGE_KEY)))
    } catch {
      setSavedTables([])
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ size, grids, symmetric, unlockFixed })
      )
    } catch {
      // localStorage が使えない環境でも編集は継続する
    }
  }, [loaded, size, grids, symmetric, unlockFixed])

  const grid = grids[size]

  const persistSaved = useCallback((next: SavedTable[]) => {
    setSavedTables(next)
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // 保存失敗時も画面の状態は更新する
    }
  }, [])

  const switchSize = useCallback(
    (nextSize: TableSize) => {
      if (nextSize === size) return
      setGrids((prev) => ({
        ...prev,
        [nextSize]: mergeSharedCells(prev[size], prev[nextSize]),
      }))
      setSize(nextSize)
      if (nextSize === 3) setBrush((b) => (b === '~' ? 'cycle' : b))
    },
    [size]
  )

  const editCell = useCallback(
    (i: number, j: number, explicit?: CellVal | 'cycle') => {
      if (!canEditCell(size, i, j, unlockFixed)) return
      const mode = explicit === undefined ? brush : explicit
      const val = mode === 'cycle' ? nextValue(grid[i][j], size) : mode
      if (val === '~' && size === 3) return
      setGrids((prev) => ({
        ...prev,
        [size]: applyEdit(prev[size], i, j, val, symmetric),
      }))
    },
    [size, unlockFixed, brush, grid, symmetric]
  )

  // 4^7 / 3^3 の自由セルへの適用。エディタの12マスロック(unlockFixed)とは独立に、{+, -} の2x2以外は常に対称編集できる
  const editSpaceCell = useCallback(
    (i: number, j: number, val: Sym) => {
      if (i < 2 && j < 2) return
      setGrids((prev) => ({
        ...prev,
        [size]: applyEdit(prev[size], i, j, val, true),
      }))
    },
    [size]
  )

  const loadTable = useCallback(
    (nextGrid: Grid, nextSize: TableSize, keepSymmetric = true) => {
      setSize(nextSize)
      setGrids((prev) => ({ ...prev, [nextSize]: nextGrid }))
      setSymmetric(keepSymmetric)
      if (nextSize === 3 && brush === '~') setBrush('cycle')
    },
    [brush]
  )

  const saveCurrent = useCallback(
    (name: string) => {
      const trimmed = name.trim().slice(0, 80)
      const item: SavedTable = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
        name: trimmed || `${size}×${size} パターン ${savedTables.length + 1}`,
        size,
        grid,
        symmetric,
        unlockFixed,
        savedAt: new Date().toISOString(),
      }
      persistSaved(upsertSavedTable(savedTables, item))
    },
    [size, grid, symmetric, unlockFixed, savedTables, persistSaved]
  )

  const deleteSaved = useCallback(
    (id: string) => {
      persistSaved(savedTables.filter((t) => t.id !== id))
    },
    [savedTables, persistSaved]
  )

  const renameSaved = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim().slice(0, 80)
      if (!trimmed) return
      persistSaved(
        savedTables.map((t) => (t.id === id ? { ...t, name: trimmed } : t))
      )
    },
    [savedTables, persistSaved]
  )

  const clearCells = useCallback(() => {
    setGrids((prev) => ({ ...prev, [size]: clearEditable(size, prev[size]) }))
  }, [size])

  const importSaved = useCallback(
    (raw: string): number => {
      const imported = parseSavedTables(raw)
      if (imported.length === 0) return 0
      const next = imported.reduce<SavedTable[]>(
        (acc, item) => upsertSavedTable(acc, item),
        savedTables
      )
      persistSaved(next)
      return imported.length
    },
    [savedTables, persistSaved]
  )

  return useMemo(
    () => ({
      size,
      grid,
      grids,
      symmetric,
      unlockFixed,
      brush,
      savedTables,
      setSymmetric,
      setUnlockFixed,
      setBrush,
      switchSize,
      editCell,
      editSpaceCell,
      loadTable,
      saveCurrent,
      deleteSaved,
      renameSaved,
      clearCells,
      importSaved,
    }),
    [
      size,
      grid,
      grids,
      symmetric,
      unlockFixed,
      brush,
      savedTables,
      switchSize,
      editCell,
      editSpaceCell,
      loadTable,
      saveCurrent,
      deleteSaved,
      renameSaved,
      clearCells,
      importSaved,
    ]
  )
}

export type PleccativeEditor = ReturnType<typeof usePleccativeEditor>

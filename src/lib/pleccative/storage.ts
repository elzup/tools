import { SYMS_BY_SIZE, renderMarkdown, sameTable } from './grid'
import type { CellVal, Grid, SavedTable, TableSize } from './types'

export const SAVED_STORAGE_KEY = 'pleccative-saved-tables-v1'

const isValidCell = (size: TableSize, value: unknown): value is CellVal =>
  value === null ||
  (typeof value === 'string' &&
    (SYMS_BY_SIZE[size] as readonly string[]).includes(value))

const parseGrid = (value: unknown, size: TableSize): Grid | null => {
  if (!Array.isArray(value) || value.length !== size) return null
  const rows: CellVal[][] = []
  for (const row of value) {
    if (
      !Array.isArray(row) ||
      row.length !== size ||
      !row.every((v) => isValidCell(size, v))
    ) {
      return null
    }
    rows.push([...row] as CellVal[])
  }
  return rows
}

const parseEntry = (value: unknown): SavedTable | null => {
  if (typeof value !== 'object' || value === null) return null
  const rec = value as Record<string, unknown>
  if (rec.size !== 3 && rec.size !== 4) return null
  if (typeof rec.id !== 'string' || typeof rec.name !== 'string') return null
  const grid = parseGrid(rec.grid, rec.size)
  if (!grid) return null
  return {
    id: rec.id,
    name: rec.name.slice(0, 80),
    size: rec.size,
    grid,
    symmetric: rec.symmetric !== false,
    unlockFixed: rec.unlockFixed === true,
    savedAt: typeof rec.savedAt === 'string' ? rec.savedAt : '',
    ...(typeof rec.note === 'string' && rec.note.trim()
      ? { note: rec.note.slice(0, 2000) }
      : {}),
  }
}

export const parseSavedTables = (raw: string | null): SavedTable[] => {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as Record<string, unknown>).tables)
        ? ((parsed as Record<string, unknown>).tables as unknown[])
        : null
    if (!list) return []
    return list
      .map(parseEntry)
      .filter((entry): entry is SavedTable => entry !== null)
  } catch {
    return []
  }
}

export const serializeSavedTables = (tables: readonly SavedTable[]): string =>
  JSON.stringify({ version: 1, tables }, null, 2)

export const upsertSavedTable = (
  list: readonly SavedTable[],
  item: SavedTable
): SavedTable[] => {
  const existing = list.find((entry) => sameTable(entry.grid, item.grid))
  const next: SavedTable =
    item.note === undefined && existing?.note !== undefined
      ? { ...item, note: existing.note }
      : item
  const rest = list.filter(
    (entry) => entry.id !== item.id && !sameTable(entry.grid, item.grid)
  )
  return [next, ...rest]
}

export type ShareListItem = {
  name: string
  size: TableSize
  grid: Grid
  summary: string
  note?: string
}

export const formatShareListText = (
  items: readonly ShareListItem[]
): string => {
  const lines = [
    'Pleccative 数 掛け算表パターン集',
    '（+, - は実数と同じ掛け算。|, ~ は正負どちらでもない記号）',
    '',
  ]
  for (const size of [3, 4] as const) {
    const group = items.filter((it) => it.size === size)
    if (group.length === 0) continue
    lines.push(`■ ${size}×${size}`, '')
    for (const it of group) {
      lines.push(
        `【${it.name}】 ${it.summary}`,
        renderMarkdown(it.grid, it.size)
      )
      if (it.note) lines.push(it.note)
      lines.push('')
    }
  }
  return lines.join('\n').trimEnd()
}

export const formatTablesForAnalysis = (
  tables: readonly SavedTable[]
): string => {
  const sections = tables.map(
    (t, idx) =>
      `## ${idx + 1}. ${t.size}×${t.size}（現在の名前: ${t.name}）\n\n${t.note ? `既存メモ: ${t.note}\n\n` : ''}${renderMarkdown(t.grid, t.size)}`
  )
  return [
    '以下の Pleccative 掛け算表に、性質に基づいた名前を付けて代数構造を分析してください。',
    '最後に、各表の name と note を反映した JSON を返してください。',
    '',
    ...sections,
    '',
    '```json',
    serializeSavedTables(tables),
    '```',
  ].join('\n')
}

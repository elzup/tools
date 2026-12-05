import { Box, Typography, alpha } from '@mui/material'
import { LAYER_COLOR, type Selection, emphasisOf, fieldSx } from './parts'
import type { Field, Layer } from './types'

const ROW_BITS = 32
const BITS = Array.from({ length: ROW_BITS }, (_, i) => i)
// 1bit 欄に TCP の "CWR" 程度の 3 文字が収まる最小幅
const COL_MIN_PX = 20
const OFFSET_COL_PX = 44
// 長いフィールドの 2 行目以降は中身が無いので低くする (ICMP のデータ 40 byte が 10 行の壁にならないように)
const ROW_START = 'minmax(46px, auto)'
const ROW_CONTINUED = '16px'

type Span = { row: number; rowSpan: number; col: number; span: number }
type Segment = Span & { field: Field; isLabel: boolean }

const rowOf = (bit: number) => Math.floor(bit / ROW_BITS)

/**
 * RFC の図と同じく 32bit で折り返す。行をまたぐフィールドは
 * 「先頭の端数行 / 行ちょうどの部分 (縦に結合) / 末尾の端数行」の最大 3 つに分ける
 */
const split = (rel: number, bits: number): Span[] => {
  const end = rel + bits
  if (rowOf(rel) === rowOf(end - 1)) {
    return [{ row: rowOf(rel), rowSpan: 1, col: rel % ROW_BITS, span: bits }]
  }
  const headEnd = Math.ceil(rel / ROW_BITS) * ROW_BITS
  const tailStart = Math.floor(end / ROW_BITS) * ROW_BITS
  return [
    ...(rel < headEnd
      ? [
          {
            row: rowOf(rel),
            rowSpan: 1,
            col: rel % ROW_BITS,
            span: headEnd - rel,
          },
        ]
      : []),
    ...(headEnd < tailStart
      ? [
          {
            row: rowOf(headEnd),
            rowSpan: (tailStart - headEnd) / ROW_BITS,
            col: 0,
            span: ROW_BITS,
          },
        ]
      : []),
    ...(tailStart < end
      ? [{ row: rowOf(tailStart), rowSpan: 1, col: 0, span: end - tailStart }]
      : []),
  ]
}

const toSegments = (layer: Layer): Segment[] =>
  layer.fields.flatMap((field) => {
    const parts = split(field.bitOffset - layer.byteOffset * 8, field.bits)
    // 名前は一番広い部分に 1 回だけ書く
    const area = (p: Span) => p.span * p.rowSpan
    const widest = parts.reduce((best, p) => (area(p) > area(best) ? p : best))
    return parts.map((p) => ({ ...p, field, isLabel: p === widest }))
  })

const SegmentCell = ({
  s,
  color,
  sel,
}: {
  s: Segment
  color: string
  sel: Selection
}) => {
  const isNarrow = s.span <= 2
  const label = isNarrow ? (s.field.abbr ?? s.field.name) : s.field.name
  return (
    <Box
      role="listitem"
      title={`${s.field.name}: ${s.field.show}`}
      onClick={() => sel.onSelect(s.field.id)}
      onMouseEnter={() => sel.onHover(s.field.id)}
      onMouseLeave={() => sel.onHover(null)}
      sx={{
        gridColumn: `${s.col + 2} / span ${s.span}`,
        gridRow: `${s.row + 1} / span ${s.rowSpan}`,
        border: '1px solid',
        borderColor: alpha(color, 0.4),
        px: isNarrow ? 0 : 0.5,
        py: 0.25,
        minWidth: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
        ...fieldSx(color, emphasisOf(s.field.id, sel.selectedId, sel.hoverId)),
      }}
    >
      <Typography
        noWrap
        sx={{
          fontSize: s.span === 1 ? 9 : isNarrow ? 10 : 12,
          fontWeight: 700,
          maxWidth: '100%',
        }}
      >
        {s.isLabel ? label : '…'}
      </Typography>
      {s.isLabel && (
        <Typography
          noWrap
          color="text.secondary"
          sx={{
            fontSize: isNarrow ? 10 : 11,
            fontFamily: 'monospace',
            maxWidth: '100%',
          }}
        >
          {s.field.show}
        </Typography>
      )}
    </Box>
  )
}

const BitGrid = ({ layer, sel }: { layer: Layer; sel: Selection }) => {
  const color = LAYER_COLOR[layer.id]
  const segments = toSegments(layer)
  const rows = Math.ceil((layer.byteLength * 8) / ROW_BITS)
  const startRows = new Set(segments.map((s) => s.row))
  const gridCols = `${OFFSET_COL_PX}px repeat(${ROW_BITS}, minmax(${COL_MIN_PX}px, 1fr))`
  const minWidth = OFFSET_COL_PX + ROW_BITS * COL_MIN_PX

  return (
    <Box sx={{ overflowX: 'auto', mb: 2 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: gridCols,
          minWidth,
          fontSize: 10,
          color: 'text.secondary',
          fontFamily: 'monospace',
        }}
      >
        <Box />
        {BITS.map((b) => (
          <Box
            key={b}
            sx={{
              textAlign: 'center',
              borderLeft: b % 8 === 0 ? '1px solid' : 'none',
              borderColor: 'divider',
            }}
          >
            {b}
          </Box>
        ))}
      </Box>
      <Box
        role="list"
        aria-label={`${layer.title} のビット配置`}
        sx={{
          display: 'grid',
          gridTemplateColumns: gridCols,
          gridTemplateRows: Array.from({ length: rows }, (_, r) =>
            startRows.has(r) ? ROW_START : ROW_CONTINUED
          ).join(' '),
          minWidth,
          border: '1px solid',
          borderColor: 'divider',
          borderLeft: 'none',
        }}
      >
        {Array.from({ length: rows }, (_, r) => (
          <Box
            key={`off-${r}`}
            sx={{
              gridColumn: 1,
              gridRow: r + 1,
              fontFamily: 'monospace',
              fontSize: startRows.has(r) ? 11 : 9,
              lineHeight: startRows.has(r) ? undefined : '16px',
              color: 'text.secondary',
              textAlign: 'right',
              pr: 0.75,
              pt: startRows.has(r) ? 0.5 : 0,
              borderLeft: '1px solid',
              borderColor: 'divider',
            }}
          >
            +{r * 4}
          </Box>
        ))}
        {segments.map((s) => (
          <SegmentCell
            key={`${s.field.id}-${s.row}`}
            s={s}
            color={color}
            sel={sel}
          />
        ))}
      </Box>
    </Box>
  )
}

export default BitGrid

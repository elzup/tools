import { Box, Typography, alpha } from '@mui/material'
import { LAYER_COLOR, type Selection, emphasisOf, fieldSx } from './parts'
import type { Layer } from './types'

const ROW_BITS = 32
const BITS = Array.from({ length: ROW_BITS }, (_, i) => i)

type Segment = {
  id: string
  name: string
  show: string
  row: number
  rowSpan: number
  col: number
  span: number
  isHead: boolean
}

/** RFC の図と同じく 32bit で折り返す。行をまたぐフィールドは行ごとに切り、行ちょうどなら縦に結合する */
const toSegments = (layer: Layer): Segment[] =>
  layer.fields.flatMap((f) => {
    const rel = f.bitOffset - layer.byteOffset * 8
    const base = { id: f.id, name: f.name, show: f.show }
    if (rel % ROW_BITS === 0 && f.bits % ROW_BITS === 0) {
      return [
        {
          ...base,
          row: rel / ROW_BITS,
          rowSpan: f.bits / ROW_BITS,
          col: 0,
          span: ROW_BITS,
          isHead: true,
        },
      ]
    }
    const firstRow = Math.floor(rel / ROW_BITS)
    const lastRow = Math.floor((rel + f.bits - 1) / ROW_BITS)
    return Array.from({ length: lastRow - firstRow + 1 }, (_, k) => {
      const row = firstRow + k
      const start = Math.max(rel, row * ROW_BITS)
      const end = Math.min(rel + f.bits, (row + 1) * ROW_BITS)
      return {
        ...base,
        row,
        rowSpan: 1,
        col: start - row * ROW_BITS,
        span: end - start,
        isHead: k === 0,
      }
    })
  })

const BitGrid = ({ layer, sel }: { layer: Layer; sel: Selection }) => {
  const color = LAYER_COLOR[layer.id]
  const segments = toSegments(layer)
  const rows = Math.ceil((layer.byteLength * 8) / ROW_BITS)
  const gridCols = `44px repeat(${ROW_BITS}, minmax(17px, 1fr))`

  return (
    <Box sx={{ overflowX: 'auto', mb: 2 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: gridCols,
          minWidth: 44 + ROW_BITS * 17,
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
        aria-label={`${layer.title} ヘッダのビット配置`}
        sx={{
          display: 'grid',
          gridTemplateColumns: gridCols,
          gridAutoRows: 'minmax(46px, auto)',
          minWidth: 44 + ROW_BITS * 17,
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
              fontSize: 11,
              color: 'text.secondary',
              textAlign: 'right',
              pr: 0.75,
              pt: 0.5,
              borderLeft: '1px solid',
              borderColor: 'divider',
            }}
          >
            +{r * 4}
          </Box>
        ))}
        {segments.map((s) => (
          <Box
            key={`${s.id}-${s.row}`}
            role="listitem"
            title={`${s.name}: ${s.show}`}
            onClick={() => sel.onSelect(s.id)}
            onMouseEnter={() => sel.onHover(s.id)}
            onMouseLeave={() => sel.onHover(null)}
            sx={{
              gridColumn: `${s.col + 2} / span ${s.span}`,
              gridRow: `${s.row + 1} / span ${s.rowSpan}`,
              border: '1px solid',
              borderColor: alpha(color, 0.4),
              px: 0.5,
              py: 0.25,
              minWidth: 0,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
              ...fieldSx(color, emphasisOf(s.id, sel.selectedId, sel.hoverId)),
            }}
          >
            <Typography
              noWrap
              sx={{ fontSize: 12, fontWeight: 700, maxWidth: '100%' }}
            >
              {s.isHead ? s.name : '…'}
            </Typography>
            {s.isHead && (
              <Typography
                noWrap
                color="text.secondary"
                sx={{ fontSize: 11, fontFamily: 'monospace', maxWidth: '100%' }}
              >
                {s.show}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

export default BitGrid

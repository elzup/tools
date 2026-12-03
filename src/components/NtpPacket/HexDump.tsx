import { Box, Paper } from '@mui/material'
import { useMemo } from 'react'
import { byteRange, fieldsAtByte } from './frame'
import { LAYER_COLOR, type Emphasis, type Selection, fieldSx } from './parts'
import { toHex } from './bytes'
import type { Field, Frame } from './types'

const BYTES_PER_ROW = 16
// 小さい文字の背景なので、ビット図 (0.12) より濃くしないと層の境目が見えない
const HEX_BASE_ALPHA = 0.24

const inField = (i: number, f: Field | undefined) => {
  if (!f) return false
  const [from, to] = byteRange(f)
  return i >= from && i < to
}

/** 同じバイトに複数フィールドがあるとき、クリックのたびに次のフィールドへ回す */
const nextAt = (at: Field[], selectedId: string | null): Field => {
  const idx = at.findIndex((f) => f.id === selectedId)
  return at[(idx + 1) % at.length]
}

const printable = (b: number) =>
  b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.'

const HexDump = ({ frame, sel }: { frame: Frame; sel: Selection }) => {
  const byField = useMemo(
    () => Array.from(frame.bytes, (_, i) => fieldsAtByte(frame, i)),
    [frame]
  )
  const selected = frame.fields.find((f) => f.id === sel.selectedId)
  const hovered = frame.fields.find((f) => f.id === sel.hoverId)
  const rows = Math.ceil(frame.bytes.length / BYTES_PER_ROW)

  const emphasisAt = (i: number): Emphasis =>
    inField(i, selected) ? 'selected' : inField(i, hovered) ? 'hover' : 'none'

  return (
    <Paper
      variant="outlined"
      sx={{ p: 1.5, overflowX: 'auto', fontFamily: 'monospace', fontSize: 13 }}
    >
      {Array.from({ length: rows }, (_, r) => {
        const start = r * BYTES_PER_ROW
        const idx = Array.from(
          { length: Math.min(BYTES_PER_ROW, frame.bytes.length - start) },
          (_, k) => start + k
        )
        return (
          <Box
            key={r}
            sx={{ display: 'flex', alignItems: 'center', whiteSpace: 'pre' }}
          >
            <Box component="span" sx={{ color: 'text.secondary', mr: 1.5 }}>
              {toHex(start, 4)}
            </Box>
            {idx.map((i) => {
              const at = byField[i]
              const isFcs = at[0]?.id === frame.fcs.id
              return (
                <Box
                  key={i}
                  component="span"
                  onClick={() =>
                    at.length && sel.onSelect(nextAt(at, sel.selectedId).id)
                  }
                  onMouseEnter={() => at[0] && sel.onHover(at[0].id)}
                  onMouseLeave={() => sel.onHover(null)}
                  sx={{
                    px: '3px',
                    py: '1px',
                    mr: i % 8 === 7 ? 1 : '2px',
                    borderRadius: 0.5,
                    ...fieldSx(
                      LAYER_COLOR[at[0]?.layer ?? 'phy'],
                      emphasisAt(i),
                      HEX_BASE_ALPHA
                    ),
                    ...(isFcs && { textDecoration: 'underline dotted' }),
                  }}
                >
                  {toHex(frame.bytes[i], 2)}
                </Box>
              )
            })}
            {Array.from({ length: BYTES_PER_ROW - idx.length }, (_, k) => {
              const i = start + idx.length + k
              return (
                <Box
                  key={`pad-${k}`}
                  component="span"
                  aria-hidden
                  sx={{
                    px: '3px',
                    mr: i % 8 === 7 ? 1 : '2px',
                    visibility: 'hidden',
                  }}
                >
                  00
                </Box>
              )
            })}
            <Box component="span" sx={{ ml: 1, color: 'text.secondary' }}>
              {idx.map((i) => printable(frame.bytes[i])).join('')}
            </Box>
          </Box>
        )
      })}
    </Paper>
  )
}

export default HexDump

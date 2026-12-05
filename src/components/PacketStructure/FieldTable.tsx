import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material'
import { LAYER_COLOR, type Selection, emphasisOf, fieldSx } from './parts'
import type { Field } from './types'

// Traffic Class のようにバイト境界をまたぐ 8bit は byte と呼ぶと位置を誤解させるので bit で書く
const bitsLabel = (f: Field) =>
  f.bits % 8 === 0 && f.bitOffset % 8 === 0
    ? `${f.bits / 8} byte`
    : `${f.bits} bit`

// 層ごとの表を縦に並べたとき列の位置が揃うよう、説明以外の列幅を固定する
const HEAD = { fontWeight: 700, whiteSpace: 'nowrap' } as const
// 狭い画面では 4 列だと役割が横スクロールの先に追いやられるので、長さと役割をフィールド名の下に畳む
const WIDE_ONLY = { display: { xs: 'none', md: 'table-cell' } } as const
const NARROW_ONLY = { display: { xs: 'block', md: 'none' } } as const

const FieldTable = ({ fields, sel }: { fields: Field[]; sel: Selection }) => (
  <TableContainer component={Paper} variant="outlined">
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell sx={{ ...HEAD, width: { md: 190 } }}>フィールド</TableCell>
          <TableCell sx={{ ...HEAD, ...WIDE_ONLY, width: { md: 72 } }}>
            長さ
          </TableCell>
          <TableCell sx={{ ...HEAD, width: { md: 200 } }}>
            サンプルの値
          </TableCell>
          <TableCell sx={{ ...HEAD, ...WIDE_ONLY }}>役割</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {fields.map((f) => {
          const emphasis = emphasisOf(f.id, sel.selectedId, sel.hoverId)
          return (
            <TableRow
              key={f.id}
              onClick={() => sel.onSelect(f.id)}
              onMouseEnter={() => sel.onHover(f.id)}
              onMouseLeave={() => sel.onHover(null)}
              sx={{
                ...fieldSx(LAYER_COLOR[f.layer], emphasis),
                ...(emphasis === 'none' && { backgroundColor: 'transparent' }),
              }}
            >
              <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {f.name}
                <Box
                  component="span"
                  sx={{
                    ...NARROW_ONLY,
                    fontWeight: 400,
                    color: 'text.secondary',
                  }}
                >
                  {bitsLabel(f)}
                </Box>
                <Box
                  component="span"
                  sx={{
                    ...NARROW_ONLY,
                    fontWeight: 400,
                    fontSize: 13,
                    mt: 0.5,
                    whiteSpace: 'normal',
                  }}
                >
                  {f.desc}
                </Box>
              </TableCell>
              <TableCell sx={{ ...WIDE_ONLY, whiteSpace: 'nowrap' }}>
                {bitsLabel(f)}
              </TableCell>
              <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                {f.show}
              </TableCell>
              <TableCell sx={{ ...WIDE_ONLY, fontSize: 13, minWidth: 260 }}>
                {f.desc}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  </TableContainer>
)

export default FieldTable

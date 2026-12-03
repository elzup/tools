import {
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

const FieldTable = ({ fields, sel }: { fields: Field[]; sel: Selection }) => (
  <TableContainer component={Paper} variant="outlined">
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell sx={{ ...HEAD, width: { md: 190 } }}>フィールド</TableCell>
          <TableCell sx={{ ...HEAD, width: { md: 72 } }}>長さ</TableCell>
          <TableCell sx={{ ...HEAD, width: { md: 200 } }}>
            サンプルの値
          </TableCell>
          <TableCell sx={HEAD}>役割</TableCell>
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
              </TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {bitsLabel(f)}
              </TableCell>
              <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
                {f.show}
              </TableCell>
              <TableCell sx={{ fontSize: 13, minWidth: { xs: 220, md: 260 } }}>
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

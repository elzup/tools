import { Box, Typography, alpha } from '@mui/material'
import { PHY } from './frame'
import { LAYER_COLOR, type Selection, emphasisOf, fieldSx } from './parts'
import type { Frame } from './types'

type Cell = {
  key: string
  name: string
  bytes: number
  value: string
  color: string
  fieldId?: string
  /** 横幅の重み。長いペイロードだけ縮め、短い欄も読める幅を残す */
  grow: number
}

const WIDE = 4

const EthernetStrip = ({ frame, sel }: { frame: Frame; sel: Selection }) => {
  const eth = frame.layers.find((l) => l.id === 'eth')
  if (!eth) return null
  const upper = frame.layers.filter((l) => l.id !== 'eth' && l.id !== 'pad')
  const pad = frame.layers.find((l) => l.id === 'pad')
  const payload = upper.reduce((s, l) => s + l.byteLength, 0)
  const padField = pad?.fields[0]
  const cells: Cell[] = [
    {
      key: 'pre',
      name: 'Preamble',
      bytes: PHY.preamble,
      value: '55 × 7',
      color: LAYER_COLOR.phy,
      grow: 2,
    },
    {
      key: 'sfd',
      name: 'SFD',
      bytes: PHY.sfd,
      value: 'D5',
      color: LAYER_COLOR.phy,
      grow: 1,
    },
    ...eth.fields.map((f) => ({
      key: f.id,
      name: f.name.replace(' MAC', ''),
      bytes: f.bits / 8,
      value: f.show,
      color: LAYER_COLOR.eth,
      fieldId: f.id,
      grow: f.bits / 8 >= 6 ? 3 : 2,
    })),
    {
      key: 'payload',
      name: 'Payload',
      bytes: payload,
      value: `${upper[0]?.title ?? ''} 以下`,
      color: LAYER_COLOR[upper[0]?.id ?? 'ip'],
      grow: WIDE,
    },
    ...(padField
      ? [
          {
            key: padField.id,
            name: 'Pad',
            bytes: padField.bits / 8,
            value: '00…',
            color: LAYER_COLOR.pad,
            fieldId: padField.id,
            grow: 2,
          },
        ]
      : []),
    {
      key: 'fcs',
      name: 'FCS',
      bytes: 4,
      value: frame.fcs.show.replace('CRC-32 ', ''),
      color: LAYER_COLOR.eth,
      fieldId: frame.fcs.id,
      grow: 2,
    },
    {
      key: 'ifg',
      name: 'IFG',
      bytes: PHY.ifg,
      value: '無信号',
      color: LAYER_COLOR.phy,
      grow: 2,
    },
  ]
  return (
    <Box sx={{ overflowX: 'auto', mb: 2 }}>
      <Box sx={{ display: 'flex', minWidth: 760, gap: '2px' }}>
        {cells.map((c) => {
          const isField = c.fieldId !== undefined
          const emphasis = isField
            ? emphasisOf(c.fieldId ?? '', sel.selectedId, sel.hoverId)
            : 'none'
          return (
            <Box
              key={c.key}
              onClick={() => c.fieldId && sel.onSelect(c.fieldId)}
              onMouseEnter={() => c.fieldId && sel.onHover(c.fieldId)}
              onMouseLeave={() => c.fieldId && sel.onHover(null)}
              sx={{
                flex: `${c.grow} 1 0`,
                minWidth: 0,
                border: `1px ${c.key === 'payload' ? 'dashed' : 'solid'} ${alpha(c.color, 0.6)}`,
                borderRadius: 0.5,
                p: 0.75,
                textAlign: 'center',
                ...(isField
                  ? fieldSx(c.color, emphasis)
                  : { backgroundColor: alpha(c.color, 0.1) }),
              }}
            >
              <Typography noWrap sx={{ fontSize: 12, fontWeight: 700 }}>
                {c.name}
              </Typography>
              <Typography noWrap sx={{ fontSize: 11 }} color="text.secondary">
                {c.bytes} byte
              </Typography>
              <Typography
                noWrap
                title={c.value}
                sx={{ fontSize: 11, fontFamily: 'monospace' }}
              >
                {c.value}
              </Typography>
            </Box>
          )
        })}
      </Box>
      <Box
        sx={{
          display: 'flex',
          minWidth: 760,
          mt: 0.5,
          fontSize: 11,
          color: 'text.secondary',
        }}
      >
        <Typography variant="caption" sx={{ flex: '3 1 0' }}>
          ← L1 が付ける
        </Typography>
        <Typography
          variant="caption"
          // 詰め物もキャプチャには見える (Wireshark では Padding と表示される)
          sx={{ flex: `${12 + (padField ? 2 : 0)} 1 0`, textAlign: 'center' }}
        >
          ← キャプチャ (Wireshark 等) で見える範囲 →
        </Typography>
        <Typography
          variant="caption"
          sx={{ flex: '4 1 0', textAlign: 'right' }}
        >
          NIC が検査・L1 →
        </Typography>
      </Box>
    </Box>
  )
}

export default EthernetStrip

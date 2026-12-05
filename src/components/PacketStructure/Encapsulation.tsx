import { Box, Paper, Typography, alpha } from '@mui/material'
import { PHY } from './frame'
import { LAYER_COLOR } from './parts'
import type { Frame, Layer } from './types'

type Bar = {
  from: number
  len: number
  label: string
  color: string
  /** ヘッダ等の実体 (塗る) か、下の層に包まれた中身 (枠だけ) か */
  isSolid: boolean
}

type Row = { label: string; bars: Bar[] }

const sumLength = (layers: Layer[]) =>
  layers.reduce((s, l) => s + l.byteLength, 0)

const buildRows = (frame: Frame): Row[] => {
  const pre = PHY.preamble + PHY.sfd
  const at = (offset: number) => pre + offset
  const frameLen = frame.bytes.length
  const [eth, ...rest] = frame.layers.filter((l) => l.id !== 'pad')
  const pad = frame.layers.find((l) => l.id === 'pad')
  const color = (l: Layer) => LAYER_COLOR[l.id]

  // 上の層から順に: 自分のヘッダ (塗り) + 上から預かった中身 (点線)
  const upperRows = rest.map((l, i) => {
    const inner = rest.slice(i + 1)
    const innerLen = sumLength(inner)
    const bars: Bar[] = [
      {
        from: at(l.byteOffset),
        len: l.byteLength,
        label: `${l.title} ${l.byteLength}`,
        color: color(l),
        isSolid: true,
      },
      ...(innerLen > 0
        ? [
            {
              from: at(inner[0].byteOffset),
              len: innerLen,
              label: `中身 ${innerLen}`,
              color: color(l),
              isSolid: false,
            },
          ]
        : []),
    ]
    return { label: `${l.osi} ${l.title}`, bars }
  })
  const restLen = sumLength(rest)
  const ethRow: Row = {
    label: 'L2 Ethernet',
    bars: [
      {
        from: at(0),
        len: eth.byteLength,
        label: `Eth ${eth.byteLength}`,
        color: color(eth),
        isSolid: true,
      },
      {
        from: at(eth.byteLength),
        len: restLen,
        label: `中身 ${restLen}`,
        color: color(eth),
        isSolid: false,
      },
      ...(pad
        ? [
            {
              from: at(pad.byteOffset),
              len: pad.byteLength,
              label: `詰め物 ${pad.byteLength}`,
              color: LAYER_COLOR.pad,
              isSolid: true,
            },
          ]
        : []),
      {
        from: at(frameLen - 4),
        len: 4,
        label: 'FCS',
        color: color(eth),
        isSolid: true,
      },
    ],
  }
  const phyRow: Row = {
    label: 'L1 物理',
    bars: [
      {
        from: 0,
        len: pre,
        label: `前置 ${pre}`,
        color: LAYER_COLOR.phy,
        isSolid: true,
      },
      {
        from: pre,
        len: frameLen,
        label: `フレーム ${frameLen}`,
        color: LAYER_COLOR.phy,
        isSolid: false,
      },
      {
        from: pre + frameLen,
        len: PHY.ifg,
        label: `間隔 ${PHY.ifg}`,
        color: LAYER_COLOR.phy,
        isSolid: true,
      },
    ],
  }
  return [...[...upperRows].reverse(), ethRow, phyRow]
}

/** 横幅 = バイト数。上の層の 1 ブロックが、下の層では「中身」として包まれていく様子 */
const Encapsulation = ({ frame }: { frame: Frame }) => {
  const rows = buildRows(frame)
  const total = PHY.preamble + PHY.sfd + frame.bytes.length + PHY.ifg
  const pct = (n: number) => `${(n / total) * 100}%`
  return (
    <Paper variant="outlined" sx={{ p: 2, overflowX: 'auto' }}>
      <Box sx={{ minWidth: 640 }}>
        {rows.map((row) => (
          <Box
            key={row.label}
            sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}
          >
            <Typography
              variant="body2"
              sx={{ width: 96, flexShrink: 0, fontWeight: 700, fontSize: 12 }}
            >
              {row.label}
            </Typography>
            <Box sx={{ position: 'relative', flex: 1, height: 34 }}>
              {row.bars.map((b) => (
                <Box
                  key={b.label}
                  title={`${b.label} byte`}
                  sx={{
                    position: 'absolute',
                    left: pct(b.from),
                    width: pct(b.len),
                    top: 0,
                    bottom: 0,
                    boxSizing: 'border-box',
                    border: `1.5px ${b.isSolid ? 'solid' : 'dashed'} ${b.color}`,
                    backgroundColor: b.isSolid
                      ? alpha(b.color, 0.3)
                      : alpha(b.color, 0.04),
                    borderRadius: 0.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <Typography noWrap sx={{ fontSize: 11, px: 0.25 }}>
                    {b.label}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        ))}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ pl: '96px', display: 'block' }}
        >
          横幅はバイト数に比例 (全体 {total}{' '}
          byte)。塗りはその層が足した部分、点線枠は上の層から預かった中身。
        </Typography>
      </Box>
    </Paper>
  )
}

export default Encapsulation

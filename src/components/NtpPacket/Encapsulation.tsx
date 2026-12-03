import { Box, Paper, Typography, alpha } from '@mui/material'
import { PHY } from './frame'
import { LAYER_COLOR } from './parts'
import type { Frame, LayerId } from './types'

type Bar = {
  from: number
  len: number
  label: string
  color: string
  /** ヘッダ等の実体 (塗る) か、下の層に包まれた中身 (枠だけ) か */
  isSolid: boolean
}

type Row = { label: string; bars: Bar[] }

const buildRows = (frame: Frame): Row[] => {
  const pre = PHY.preamble + PHY.sfd
  const frameLen = frame.bytes.length
  const byId = (id: LayerId) => frame.layers.find((l) => l.id === id)
  const eth = byId('eth')
  const ip = byId('ip')
  const udp = byId('udp')
  const ntp = byId('ntp')
  if (!eth || !ip || !udp || !ntp) return []
  const at = (offset: number) => pre + offset
  const ipTotal = frameLen - eth.byteLength - 4
  const udpTotal = udp.byteLength + ntp.byteLength
  return [
    {
      label: 'L7 NTP',
      bars: [
        {
          from: at(ntp.byteOffset),
          len: ntp.byteLength,
          label: `NTP ${ntp.byteLength}`,
          color: LAYER_COLOR.ntp,
          isSolid: true,
        },
      ],
    },
    {
      label: 'L4 UDP',
      bars: [
        {
          from: at(udp.byteOffset),
          len: udp.byteLength,
          label: `UDP ${udp.byteLength}`,
          color: LAYER_COLOR.udp,
          isSolid: true,
        },
        {
          from: at(ntp.byteOffset),
          len: ntp.byteLength,
          label: `データ ${ntp.byteLength}`,
          color: LAYER_COLOR.udp,
          isSolid: false,
        },
      ],
    },
    {
      label: `L3 IPv${frame.ipVersion}`,
      bars: [
        {
          from: at(ip.byteOffset),
          len: ip.byteLength,
          label: `IP ${ip.byteLength}`,
          color: LAYER_COLOR.ip,
          isSolid: true,
        },
        {
          from: at(udp.byteOffset),
          len: udpTotal,
          label: `ペイロード ${udpTotal}`,
          color: LAYER_COLOR.ip,
          isSolid: false,
        },
      ],
    },
    {
      label: 'L2 Ethernet',
      bars: [
        {
          from: at(0),
          len: eth.byteLength,
          label: `Eth ${eth.byteLength}`,
          color: LAYER_COLOR.eth,
          isSolid: true,
        },
        {
          from: at(ip.byteOffset),
          len: ipTotal,
          label: `ペイロード ${ipTotal}`,
          color: LAYER_COLOR.eth,
          isSolid: false,
        },
        {
          from: at(frameLen - 4),
          len: 4,
          label: 'FCS',
          color: LAYER_COLOR.eth,
          isSolid: true,
        },
      ],
    },
    {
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
    },
  ]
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

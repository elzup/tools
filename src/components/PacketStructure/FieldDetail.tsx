import { Box, Chip, Paper, Typography, alpha } from '@mui/material'
import { decodeNtpTimestamp, formatInstant, toHex } from './bytes'
import { byteRange } from './frame'
import { LAYER_COLOR } from './parts'
import type { Field, Frame } from './types'

const TIMESTAMP_IDS = ['ntp.ref', 'ntp.org', 'ntp.rec', 'ntp.xmt']
const BINARY_MAX_BITS = 32

const hexBytes = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => toHex(b, 2)).join(' ')

/** フィールドが掛かるバイトを 2 進で並べ、フィールドの bit だけを色付けする */
const BitView = ({ field, frame }: { field: Field; frame: Frame }) => {
  const [from, to] = byteRange(field)
  const color = LAYER_COLOR[field.layer]
  return (
    // 4 byte ぶん (32bit) はスマホの幅に収まらないので、byte の切れ目で折り返す
    <Box
      sx={{
        fontFamily: 'monospace',
        fontSize: 14,
        my: 1,
        display: 'flex',
        flexWrap: 'wrap',
        rowGap: 0.5,
      }}
    >
      {Array.from({ length: to - from }, (_, k) => {
        const byte = frame.bytes[from + k]
        return (
          <Box component="span" key={k} sx={{ mr: 1.5, whiteSpace: 'nowrap' }}>
            {Array.from({ length: 8 }, (_, b) => {
              const bit = (from + k) * 8 + b
              const isIn =
                bit >= field.bitOffset && bit < field.bitOffset + field.bits
              return (
                <Box
                  component="span"
                  key={b}
                  sx={{
                    px: '1px',
                    fontWeight: isIn ? 700 : 400,
                    color: isIn ? 'text.primary' : 'text.disabled',
                    backgroundColor: isIn ? alpha(color, 0.3) : 'transparent',
                  }}
                >
                  {(byte >> (7 - b)) & 1}
                </Box>
              )
            })}
          </Box>
        )
      })}
    </Box>
  )
}

export const TimestampBreakdown = ({ value }: { value: bigint }) => {
  const sec = value >> 32n
  const frac = value & 0xffffffffn
  const t = decodeNtpTimestamp(value)
  const isZero = value === 0n
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr',
        columnGap: 1.5,
        rowGap: 0.25,
        fontSize: 13,
        my: 1,
      }}
    >
      <Typography variant="body2" fontWeight={700}>
        上位 32bit 秒
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
        0x{toHex(sec, 8).toUpperCase()} = {sec.toLocaleString()} 秒 (1900-01-01
        から)
      </Typography>
      <Typography variant="body2" fontWeight={700}>
        下位 32bit 端数
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
        0x{toHex(frac, 8).toUpperCase()} / 2^32 ={' '}
        {(Number(frac) / 2 ** 32).toFixed(9)} 秒
      </Typography>
      <Typography variant="body2" fontWeight={700}>
        日時
      </Typography>
      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
        {isZero ? '0 = 値なし' : formatInstant(t)}
      </Typography>
    </Box>
  )
}

const FieldDetail = ({ field, frame }: { field?: Field; frame: Frame }) => {
  if (!field) {
    return (
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="body2" color="text.secondary">
          バイトかフィールドをクリックすると、ここに位置と値の読み方が出ます。
        </Typography>
      </Paper>
    )
  }
  const [from, to] = byteRange(field)
  const layer = frame.layers.find((l) => l.id === field.layer)
  const relBit = field.bitOffset - (layer?.byteOffset ?? 0) * 8
  const isSubByte = field.bits % 8 !== 0 || field.bitOffset % 8 !== 0
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Chip
          size="small"
          label={layer?.title ?? field.layer}
          sx={{ backgroundColor: alpha(LAYER_COLOR[field.layer], 0.25) }}
        />
        <Typography fontWeight={700}>{field.name}</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary">
        フレーム先頭から byte 0x{toHex(from, 4)}
        {isSubByte && ` の bit ${field.bitOffset % 8}`}・{layer?.title} ヘッダ内
        bit {relBit}〜{relBit + field.bits - 1} ・ 長さ {field.bits} bit
      </Typography>
      <Typography
        variant="body2"
        sx={{ fontFamily: 'monospace', my: 1, overflowWrap: 'anywhere' }}
      >
        {hexBytes(frame.bytes.slice(from, to))}
      </Typography>
      {field.bits <= BINARY_MAX_BITS && <BitView field={field} frame={frame} />}
      {TIMESTAMP_IDS.includes(field.id) && (
        <TimestampBreakdown value={field.value} />
      )}
      <Typography variant="body2" sx={{ fontFamily: 'monospace', mb: 1 }}>
        → {field.show}
      </Typography>
      <Typography variant="body2">{field.desc}</Typography>
    </Paper>
  )
}

export default FieldDetail

/** NTP 紀元 (1900-01-01) から UNIX 紀元 (1970-01-01) までの秒数 */
export const NTP_UNIX_DELTA = 2_208_988_800
const TWO_32 = 2 ** 32
const SHORT_SCALE = 2 ** 16

export type BitField = { bits: number; value: bigint }

const mask = (bits: number) => (1n << BigInt(bits)) - 1n

/** フィールド列を MSB から順に詰めてバイト列にする (ネットワークバイトオーダー) */
export const packBits = (fields: BitField[]): Uint8Array => {
  const totalBits = fields.reduce((s, f) => s + f.bits, 0)
  if (totalBits % 8 !== 0) {
    throw new Error(`bit 長 ${totalBits} がバイト境界に揃っていない`)
  }
  const acc = fields.reduce(
    (a, f) => (a << BigInt(f.bits)) | (f.value & mask(f.bits)),
    0n
  )
  const n = totalBits / 8
  return Uint8Array.from({ length: n }, (_, i) =>
    Number((acc >> BigInt((n - 1 - i) * 8)) & 0xffn)
  )
}

export const bytesToBigInt = (b: Uint8Array): bigint =>
  b.reduce<bigint>((a, x) => (a << 8n) | BigInt(x), 0n)

export const asciiBytes = (s: string): Uint8Array =>
  Uint8Array.from(s, (c) => c.charCodeAt(0))

export const concat = (...parts: Uint8Array[]): Uint8Array =>
  Uint8Array.from(parts.flatMap((p) => Array.from(p)))

/** 16bit 語の 1 の補数和 (桁あふれを下位に足し戻す) */
export const onesComplementSum = (bytes: Uint8Array): number =>
  Array.from({ length: Math.ceil(bytes.length / 2) }, (_, i) => {
    const lo = i * 2 + 1 < bytes.length ? bytes[i * 2 + 1] : 0
    return (bytes[i * 2] << 8) | lo
  }).reduce((s, w) => {
    const t = s + w
    return (t & 0xffff) + (t >>> 16)
  }, 0)

/** RFC 1071 のインターネットチェックサム (IPv4 ヘッダ / UDP で共通) */
export const internetChecksum = (bytes: Uint8Array): number =>
  ~onesComplementSum(bytes) & 0xffff

const CRC_TABLE = Array.from({ length: 256 }, (_, n) =>
  Array.from({ length: 8 }).reduce<number>(
    (c) => (c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1),
    n
  )
)

/** Ethernet FCS と同じ CRC-32 (IEEE 802.3, 反転入出力) */
export const crc32 = (bytes: Uint8Array): number =>
  (bytes.reduce<number>(
    (c, b) => CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8),
    0xffffffff
  ) ^
    0xffffffff) >>>
  0

/** UNIX 整数秒 + [0, 1) の端数。float 1 個だと 2026 年の秒数で端数が 0.2µs に痩せるため分ける */
export type Instant = { unix: number; frac: number }

export const instantAt = (baseUnix: number, offsetSec: number): Instant => {
  const whole = Math.floor(offsetSec)
  return { unix: baseUnix + whole, frac: offsetSec - whole }
}

/** 64bit NTP タイムスタンプ (上位 32bit 秒 / 下位 32bit 端数)。2036 年以降は era 1 として下位 32bit に折り返す */
export const encodeNtpTimestamp = (t: Instant): bigint =>
  ((BigInt(t.unix + NTP_UNIX_DELTA) & 0xffffffffn) << 32n) |
  BigInt(Math.floor(t.frac * TWO_32))

export const decodeNtpTimestamp = (v: bigint, era = 0): Instant => ({
  unix: Number(v >> 32n) + era * TWO_32 - NTP_UNIX_DELTA,
  frac: Number(v & 0xffffffffn) / TWO_32,
})

/** 32bit NTP short 形式 (16bit 秒 + 16bit 端数) */
export const encodeNtpShort = (sec: number): bigint =>
  BigInt(Math.round(sec * SHORT_SCALE))

export const decodeNtpShort = (v: bigint): number => Number(v) / SHORT_SCALE

export const formatInstant = (t: Instant): string => {
  const date = new Date(t.unix * 1000).toISOString().slice(0, 19)
  // 2^-32 秒単位の値を切り捨てると 0.293050000 が 0.293049999 に見えるので最寄りの ns に丸める
  const nanos = String(
    Math.min(999_999_999, Math.round(t.frac * 1e9))
  ).padStart(9, '0')
  return `${date.replace('T', ' ')}.${nanos} UTC`
}

export const toHex = (n: number | bigint, width: number): string =>
  n.toString(16).padStart(width, '0')

export const ipv4ToBigInt = (s: string): bigint =>
  s.split('.').reduce((a, p) => (a << 8n) | BigInt(Number(p)), 0n)

/** "::" は 1 箇所だけ許す簡易パーサ (ページ内の固定アドレス用) */
export const ipv6ToBigInt = (s: string): bigint => {
  const hasGap = s.includes('::')
  const [head, tail = ''] = s.split('::')
  const h = head ? head.split(':') : []
  const t = hasGap && tail ? tail.split(':') : []
  const zeros = hasGap ? Array(8 - h.length - t.length).fill('0') : []
  return [...h, ...zeros, ...t].reduce(
    (a, g) => (a << 16n) | BigInt(Number.parseInt(g, 16)),
    0n
  )
}

export const macToBigInt = (s: string): bigint =>
  s.split(':').reduce((a, p) => (a << 8n) | BigInt(Number.parseInt(p, 16)), 0n)

/** 2 の補数で n bit に収めた値 (Poll / Precision の符号付き 8bit 用) */
export const toUnsigned = (v: number, bits: number): bigint =>
  BigInt(v) & mask(bits)

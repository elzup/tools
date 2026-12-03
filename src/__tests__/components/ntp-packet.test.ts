import {
  concat,
  crc32,
  decodeNtpShort,
  decodeNtpTimestamp,
  encodeNtpShort,
  encodeNtpTimestamp,
  formatInstant,
  ipv6ToBigInt,
  onesComplementSum,
  packBits,
} from '../../components/NtpPacket/bytes'
import { buildFrame, fieldsAtByte } from '../../components/NtpPacket/frame'
import {
  DEFAULT_CLOCK,
  computeTimes,
  ntpDelay,
  ntpOffset,
} from '../../components/NtpPacket/timing'

const slice = (b: Uint8Array, from: number, len: number) =>
  b.slice(from, from + len)

describe('bytes', () => {
  it('packBits はサブバイトのフィールドを MSB から詰める', () => {
    const b = packBits([
      { bits: 2, value: 0n },
      { bits: 3, value: 4n },
      { bits: 3, value: 3n },
    ])
    expect(Array.from(b)).toEqual([0x23])
  })

  it('crc32 は IEEE 802.3 のチェック値に一致する', () => {
    const ascii = Uint8Array.from('123456789', (c) => c.charCodeAt(0))
    expect(crc32(ascii)).toBe(0xcbf43926)
  })

  it('NTP タイムスタンプは 1900 年起点で往復できる', () => {
    const t = { unix: 0, frac: 0.5 }
    const v = encodeNtpTimestamp(t)
    expect(v >> 32n).toBe(2_208_988_800n)
    expect(v & 0xffffffffn).toBe(0x80000000n)
    expect(decodeNtpTimestamp(v)).toEqual(t)
  })

  it('2036-02-07 06:28:16 UTC で秒フィールドが 0 に折り返す', () => {
    const wrap = { unix: Date.UTC(2036, 1, 7, 6, 28, 16) / 1000, frac: 0 }
    const v = encodeNtpTimestamp(wrap)
    expect(v).toBe(0n)
    expect(decodeNtpTimestamp(v, 1)).toEqual(wrap)
  })

  it('NTP short 形式と表示', () => {
    expect(encodeNtpShort(0.0102)).toBe(668n)
    expect(decodeNtpShort(0x10000n)).toBe(1)
    expect(formatInstant({ unix: 0, frac: 0.25 })).toBe(
      '1970-01-01 00:00:00.250000000 UTC'
    )
  })

  it('IPv6 の :: を展開する', () => {
    expect(ipv6ToBigInt('2001:db8::1')).toBe(
      0x20010db8000000000000000000000001n
    )
  })
})

describe('timing', () => {
  it('offset は θ に (行き − 帰り) / 2 の誤差が乗り、delay は往復の合計', () => {
    const t = computeTimes({ thetaMs: 25, outMs: 12, backMs: 14 })
    expect(ntpOffset(t)).toBeCloseTo(0.025 + (0.012 - 0.014) / 2, 9)
    expect(ntpDelay(t)).toBeCloseTo(0.026, 9)
  })
})

describe('buildFrame', () => {
  it.each([
    [4, 94],
    [6, 114],
  ] as const)('IPv%i のフレーム長は %i byte', (ipv, len) => {
    expect(buildFrame('response', ipv, DEFAULT_CLOCK).bytes.length).toBe(len)
  })

  it('IPv4 ヘッダチェックサムを含めた 1 の補数和は 0xFFFF', () => {
    const f = buildFrame('request', 4, DEFAULT_CLOCK)
    expect(onesComplementSum(slice(f.bytes, 14, 20))).toBe(0xffff)
  })

  it.each([
    4, 6,
  ] as const)('IPv%i の UDP チェックサムが擬似ヘッダ込みで検算できる', (ipv) => {
    const f = buildFrame('response', ipv, DEFAULT_CLOCK)
    const ipLen = ipv === 4 ? 20 : 40
    const ip = slice(f.bytes, 14, ipLen)
    const udp = slice(f.bytes, 14 + ipLen, 56)
    const pseudo =
      ipv === 4
        ? concat(slice(ip, 12, 8), Uint8Array.from([0, 17, 0, 56]))
        : concat(slice(ip, 8, 32), Uint8Array.from([0, 0, 0, 56, 0, 0, 0, 17]))
    expect(onesComplementSum(concat(pseudo, udp))).toBe(0xffff)
  })

  it('FCS 込みの CRC-32 は固定の残差 0x2144DF1C になる', () => {
    const f = buildFrame('response', 6, DEFAULT_CLOCK)
    expect(crc32(f.bytes)).toBe(0x2144df1c)
  })

  it('応答の Origin はリクエストの Transmit と同じ値', () => {
    const req = buildFrame('request', 4, DEFAULT_CLOCK)
    const res = buildFrame('response', 4, DEFAULT_CLOCK)
    const field = (fr: typeof req, id: string) =>
      fr.fields.find((x) => x.id === id)?.value
    expect(field(res, 'ntp.org')).toBe(field(req, 'ntp.xmt'))
  })

  it('NTP 先頭バイトには LI / VN / Mode の 3 フィールドが載る', () => {
    const f = buildFrame('request', 4, DEFAULT_CLOCK)
    const ntpStart = 14 + 20 + 8
    expect(f.bytes[ntpStart]).toBe(0x23)
    expect(fieldsAtByte(f, ntpStart).map((x) => x.id)).toEqual([
      'ntp.li',
      'ntp.vn',
      'ntp.mode',
    ])
  })
})

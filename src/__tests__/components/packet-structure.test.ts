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
} from '../../components/PacketStructure/bytes'
import { encodeName } from '../../components/PacketStructure/dnsFields'
import {
  buildFrame,
  fieldsAtByte,
} from '../../components/PacketStructure/frame'
import {
  PROTOCOLS,
  PROTOCOL_ORDER,
} from '../../components/PacketStructure/protocols'
import {
  DEFAULT_CLOCK,
  computeTimes,
  ntpDelay,
  ntpOffset,
} from '../../components/PacketStructure/timing'
import type { Frame, LayerId } from '../../components/PacketStructure/types'

const slice = (b: Uint8Array, from: number, len: number) =>
  b.slice(from, from + len)

const layerBytes = (f: Frame, id: LayerId) => {
  const l = f.layers.find((x) => x.id === id)
  if (!l) throw new Error(`layer ${id} が無い`)
  return slice(f.bytes, l.byteOffset, l.byteLength)
}

const fieldValue = (f: Frame, id: string) =>
  f.fields.find((x) => x.id === id)?.value

const text = (b: Uint8Array) => String.fromCharCode(...b)

/** 詰め物と FCS を除いた、中身の終わり */
const dataEnd = (f: Frame) =>
  f.layers.find((l) => l.id === 'pad')?.byteOffset ?? f.bytes.length - 4

const IP_LAYERS: LayerId[] = ['ip', 'in-ip', 'q-ip']
const ALL_CASES = PROTOCOL_ORDER.flatMap((p) =>
  PROTOCOLS[p].steps.flatMap((_, step) =>
    PROTOCOLS[p].ipVersions.map((v) => [p, step, v] as const)
  )
)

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

describe('buildFrame: 全プロトコル共通の検算', () => {
  it.each(ALL_CASES)('%s %i 通目 IPv%i', (proto, step, ipv) => {
    const f = buildFrame(proto, step, ipv, DEFAULT_CLOCK)
    // FCS 込みの CRC-32 は固定の残差になる
    expect(crc32(f.bytes)).toBe(0x2144df1c)
    expect(f.bytes.length).toBeGreaterThanOrEqual(64)
    // id は選択・ハイライトと React の key に使うので重複させない
    const ids = f.fields.map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)

    // IPv4 ヘッダ (外側・内側・引用) はどれもヘッダだけでチェックサムが合う
    for (const l of f.layers.filter((x) => IP_LAYERS.includes(x.id))) {
      const ip = layerBytes(f, l.id)
      if (ip[0] >> 4 === 4) expect(onesComplementSum(ip)).toBe(0xffff)
    }

    if (proto === 'arp') return
    const ip = f.layers.find((l) => l.id === 'ip')
    if (!ip) throw new Error('IP が無い')
    const ipHead = layerBytes(f, 'ip')
    // 長さの欄は IP の中身の実際の byte 数 (詰め物と FCS を除く) と一致する
    const ipTotal = dataEnd(f) - ip.byteOffset
    if (ipv === 4) expect((ipHead[2] << 8) | ipHead[3]).toBe(ipTotal)
    else expect((ipHead[4] << 8) | ipHead[5]).toBe(ipTotal - 40)

    const l4 = f.layers.find((l) => ['udp', 'tcp', 'icmp'].includes(l.id))
    if (!l4) throw new Error('L4 が無い')
    // VXLAN の IPv4 は外側 UDP のチェックサムを省略 (0) で送る
    if (fieldValue(f, `${l4.id}.csum`) === 0n) {
      expect([proto, ipv]).toEqual(['vxlan', 4])
      return
    }
    const rest = f.bytes.slice(l4.byteOffset, dataEnd(f))
    const proto4 = { udp: 17, tcp: 6, icmp: 1 }[l4.id as 'udp' | 'tcp' | 'icmp']
    const len = rest.length
    const pseudo =
      ipv === 4
        ? concat(
            slice(ipHead, 12, 8),
            Uint8Array.from([0, proto4, len >> 8, len & 0xff])
          )
        : concat(
            slice(ipHead, 8, 32),
            Uint8Array.from([
              0,
              0,
              len >> 8,
              len & 0xff,
              0,
              0,
              0,
              l4.id === 'icmp' ? 58 : proto4,
            ])
          )
    // IPv4 の ICMP だけは擬似ヘッダを含めない
    const covered = ipv === 4 && l4.id === 'icmp' ? rest : concat(pseudo, rest)
    expect(onesComplementSum(covered)).toBe(0xffff)
  })

  it.each([
    ['ntp', 0, 4, 94],
    ['ntp', 0, 6, 114],
    ['tcp', 0, 4, 78],
    ['tcp', 2, 4, 70],
    ['icmp', 0, 4, 102],
    ['dhcp', 0, 4, 346],
    ['vxlan', 0, 4, 152],
    ['ndp', 0, 6, 90],
  ] as const)('%s %i 通目 IPv%i のフレーム長は %i byte', (proto, step, ipv, len) => {
    expect(buildFrame(proto, step, ipv, DEFAULT_CLOCK).bytes.length).toBe(len)
  })
})

describe('buildFrame: プロトコル固有', () => {
  it('ARP は 28 byte なので 18 byte の詰め物で最小フレーム 64 byte にする', () => {
    const f = buildFrame('arp', 0, 6, DEFAULT_CLOCK)
    expect(f.bytes.length).toBe(64)
    expect(f.layers.map((l) => l.id)).toEqual(['eth', 'arp', 'pad'])
    expect(f.ipVersion).toBe(4)
    expect(Array.from(slice(f.bytes, 0, 6))).toEqual([
      255, 255, 255, 255, 255, 255,
    ])
  })

  it('NTP 応答の Origin はリクエストの Transmit と同じ値', () => {
    const req = buildFrame('ntp', 0, 4, DEFAULT_CLOCK)
    const res = buildFrame('ntp', 1, 4, DEFAULT_CLOCK)
    expect(fieldValue(res, 'ntp.org')).toBe(fieldValue(req, 'ntp.xmt'))
  })

  it('NTP 先頭バイトには LI / VN / Mode の 3 フィールドが載る', () => {
    const f = buildFrame('ntp', 0, 4, DEFAULT_CLOCK)
    const ntpStart = 14 + 20 + 8
    expect(f.bytes[ntpStart]).toBe(0x23)
    expect(fieldsAtByte(f, ntpStart).map((x) => x.id)).toEqual([
      'ntp.li',
      'ntp.vn',
      'ntp.mode',
    ])
  })

  it('TCP の 3-way handshake は互いの ISN + 1 を確認応答する', () => {
    const [syn, synAck, ack] = [0, 1, 2].map((s) =>
      buildFrame('tcp', s, 4, DEFAULT_CLOCK)
    )
    const plusOne = (f: Frame, id: string) => (fieldValue(f, id) ?? 0n) + 1n
    expect(fieldValue(synAck, 'tcp.ack')).toBe(plusOne(syn, 'tcp.seq'))
    expect(fieldValue(ack, 'tcp.seq')).toBe(plusOne(syn, 'tcp.seq'))
    expect(fieldValue(ack, 'tcp.ack')).toBe(plusOne(synAck, 'tcp.seq'))
    // 13 byte 目がフラグ。SYN = 0x02、SYN+ACK = 0x12、ACK = 0x10
    expect([syn, synAck, ack].map((f) => layerBytes(f, 'tcp')[13])).toEqual([
      0x02, 0x12, 0x10,
    ])
  })

  it.each([
    'http',
    'tls',
  ] as const)('%s の応答はリクエストのデータ長だけ確認応答番号を進める', (proto) => {
    const req = buildFrame(proto, 0, 4, DEFAULT_CLOCK)
    const res = buildFrame(proto, 1, 4, DEFAULT_CLOCK)
    const app = req.layers[req.layers.length - 1]
    expect(fieldValue(res, 'tcp.ack')).toBe(
      (fieldValue(req, 'tcp.seq') ?? 0n) + BigInt(app.byteLength)
    )
    // PSH + ACK
    expect(layerBytes(req, 'tcp')[13]).toBe(0x18)
  })

  it('HTTP はテキストで、Content-Length は本文の長さ', () => {
    const req = text(
      layerBytes(buildFrame('http', 0, 4, DEFAULT_CLOCK), 'http')
    )
    expect(req.startsWith('GET / HTTP/1.1\r\nHost: example.com\r\n')).toBe(true)
    expect(req.endsWith('\r\n\r\n')).toBe(true)
    const res = text(
      layerBytes(buildFrame('http', 1, 4, DEFAULT_CLOCK), 'http')
    )
    const [head, body] = res.split('\r\n\r\n')
    expect(head).toContain(`Content-Length: ${body.length}`)
  })

  it('TLS のレコード長とハンドシェイク長が中身と合い、SNI が平文で入る', () => {
    for (const step of [0, 1]) {
      const tls = layerBytes(buildFrame('tls', step, 4, DEFAULT_CLOCK), 'tls')
      expect((tls[3] << 8) | tls[4]).toBe(tls.length - 5)
      expect((tls[6] << 16) | (tls[7] << 8) | tls[8]).toBe(tls.length - 9)
    }
    const hello = layerBytes(buildFrame('tls', 0, 4, DEFAULT_CLOCK), 'tls')
    expect(text(hello)).toContain('example.com')
  })

  it('DHCP は 0.0.0.0 から全員宛てに始まり、4 通とも同じ Transaction ID', () => {
    const frames = [0, 1, 2, 3].map((s) =>
      buildFrame('dhcp', s, 6, DEFAULT_CLOCK)
    )
    const discover = frames[0]
    expect(discover.ipVersion).toBe(4)
    expect(Array.from(slice(discover.bytes, 0, 6))).toEqual(Array(6).fill(255))
    const ip = layerBytes(discover, 'ip')
    expect(Array.from(slice(ip, 12, 8))).toEqual([
      0, 0, 0, 0, 255, 255, 255, 255,
    ])
    expect(new Set(frames.map((f) => fieldValue(f, 'dhcp.xid'))).size).toBe(1)
    expect(frames.map((f) => layerBytes(f, 'dhcp').length)).toEqual([
      300, 300, 300, 300,
    ])
    // Option 53 (メッセージの種類) は magic cookie の直後
    expect(frames.map((f) => layerBytes(f, 'dhcp')[242])).toEqual([1, 2, 3, 5])
    expect(fieldValue(frames[1], 'dhcp.yiaddr')).toBe(0xc000020an)
  })

  it.each([
    4, 6,
  ] as const)('traceroute IPv%i の Time Exceeded は TTL=1 の探りの先頭を引用する', (ipv) => {
    const probe = buildFrame('trace', 0, ipv, DEFAULT_CLOCK)
    const reply = buildFrame('trace', 1, ipv, DEFAULT_CLOCK)
    const probeIp = layerBytes(probe, 'ip')
    expect(probeIp[ipv === 4 ? 8 : 7]).toBe(1)
    const quote = concat(layerBytes(reply, 'q-ip'), layerBytes(reply, 'q-icmp'))
    const original = probe.bytes.slice(
      probe.layers[1].byteOffset,
      probe.bytes.length - 4
    )
    // IPv4 は IP ヘッダ + 先頭 8 byte、IPv6 は丸ごと
    expect(quote.length).toBe(ipv === 4 ? 28 : original.length)
    expect(Array.from(quote)).toEqual(
      Array.from(original.slice(0, quote.length))
    )
  })

  it('NDP の要請は要請ノードマルチキャストへ Hop Limit 255 で送る', () => {
    const ns = buildFrame('ndp', 0, 4, DEFAULT_CLOCK)
    expect(ns.ipVersion).toBe(6)
    expect(Array.from(slice(ns.bytes, 0, 6))).toEqual([
      0x33, 0x33, 0xff, 0, 0, 1,
    ])
    const ip = layerBytes(ns, 'ip')
    expect(ip[7]).toBe(255)
    expect(fieldValue(ns, 'icmp.target')).toBe(
      0xfe800000000000000000000000000001n
    )
  })

  it('VXLAN は UDP 4789 の中に VNI と内側の Ethernet フレームを入れる', () => {
    const f = buildFrame('vxlan', 0, 6, DEFAULT_CLOCK)
    expect(fieldValue(f, 'udp.dport')).toBe(4789n)
    expect(fieldValue(f, 'vxlan.vni')).toBe(5001n)
    expect(f.layers.map((l) => l.id)).toEqual([
      'eth',
      'ip',
      'udp',
      'vxlan',
      'in-eth',
      'in-ip',
      'in-icmp',
    ])
    expect(onesComplementSum(layerBytes(f, 'in-icmp'))).toBe(0xffff)
  })

  it('DNS の名前はラベル長を前置し、応答の圧縮ポインタは QNAME を指す', () => {
    expect(Array.from(encodeName('a.bc'))).toEqual([1, 97, 2, 98, 99, 0])
    const dns = layerBytes(buildFrame('dns', 1, 4, DEFAULT_CLOCK), 'dns')
    const pointerAt = 12 + encodeName('example.com').length + 4
    const pointer = (dns[pointerAt] << 8) | dns[pointerAt + 1]
    expect(pointer >> 14).toBe(0b11)
    expect(dns[pointer & 0x3fff]).toBe(7)
  })
})

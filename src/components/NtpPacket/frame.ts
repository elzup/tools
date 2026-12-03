import {
  concat,
  crc32,
  internetChecksum,
  ipv4ToBigInt,
  ipv6ToBigInt,
  packBits,
} from './bytes'
import {
  type Endpoints,
  endpoints,
  ethFields,
  fcsField,
  ipv4Fields,
  ipv6Fields,
  udpFields,
} from './netFields'
import { ntpFields } from './ntpFields'
import { type Clock, computeTimes } from './timing'
import type {
  Direction,
  Field,
  FieldSpec,
  Frame,
  IpVersion,
  Layer,
  LayerId,
} from './types'

/** L1 で付く前後の固定長 (byte)。キャプチャには出ない */
export const PHY = { preamble: 7, sfd: 1, ifg: 12 } as const
export const MIN_FRAME_BYTES = 64

const UDP_HEADER_BYTES = 8
const IPV4_HEADER_BYTES = 20
const IPV6_HEADER_BYTES = 40
const UDP_PROTOCOL = 17

const LAYER_TITLE: Record<LayerId, string> = {
  eth: 'Ethernet',
  ip: 'IP',
  udp: 'UDP',
  ntp: 'NTP',
}

const place = (layer: LayerId, specs: FieldSpec[], startBit: number) =>
  specs.reduce<{ fields: Field[]; bit: number }>(
    (acc, s) => ({
      fields: [
        ...acc.fields,
        { ...s, id: `${layer}.${s.key}`, layer, bitOffset: acc.bit },
      ],
      bit: acc.bit + s.bits,
    }),
    { fields: [], bit: startBit }
  ).fields

const pseudoHeader = (ipv: IpVersion, ep: Endpoints, udpLength: number) =>
  ipv === 4
    ? packBits([
        { bits: 32, value: ipv4ToBigInt(ep.srcIp) },
        { bits: 32, value: ipv4ToBigInt(ep.dstIp) },
        { bits: 8, value: 0n },
        { bits: 8, value: BigInt(UDP_PROTOCOL) },
        { bits: 16, value: BigInt(udpLength) },
      ])
    : packBits([
        { bits: 128, value: ipv6ToBigInt(ep.srcIp) },
        { bits: 128, value: ipv6ToBigInt(ep.dstIp) },
        { bits: 32, value: BigInt(udpLength) },
        { bits: 24, value: 0n },
        { bits: 8, value: BigInt(UDP_PROTOCOL) },
      ])

const buildUdp = (ipv: IpVersion, ep: Endpoints, payload: Uint8Array) => {
  const length = UDP_HEADER_BYTES + payload.length
  const draft = packBits(udpFields(ep, length, 0))
  const sum = internetChecksum(
    concat(pseudoHeader(ipv, ep, length), draft, payload)
  )
  // 計算結果が 0 のときは「チェックサム無し」と区別するため 0xFFFF を送る (RFC 768)
  return udpFields(ep, length, sum === 0 ? 0xffff : sum)
}

const buildIp = (ipv: IpVersion, ep: Endpoints, payloadLength: number) => {
  if (ipv === 6) return ipv6Fields(ep, payloadLength)
  const total = IPV4_HEADER_BYTES + payloadLength
  const draft = packBits(ipv4Fields(ep, total, 0))
  return ipv4Fields(ep, total, internetChecksum(draft))
}

export const ipHeaderBytes = (ipv: IpVersion) =>
  ipv === 4 ? IPV4_HEADER_BYTES : IPV6_HEADER_BYTES

export const buildFrame = (
  direction: Direction,
  ipVersion: IpVersion,
  clock: Clock
): Frame => {
  const ep = endpoints(direction, ipVersion)
  const ntpSpecs = ntpFields(direction, computeTimes(clock))
  const ntpBytes = packBits(ntpSpecs)
  const udpSpecs = buildUdp(ipVersion, ep, ntpBytes)
  const udpBytes = packBits(udpSpecs)
  const ipSpecs = buildIp(ipVersion, ep, udpBytes.length + ntpBytes.length)
  const ipBytes = packBits(ipSpecs)
  const ethSpecs = ethFields(ep, ipVersion)
  const ethBytes = packBits(ethSpecs)
  const body = concat(ethBytes, ipBytes, udpBytes, ntpBytes)
  const fcsSpec = fcsField(crc32(body))
  const bytes = concat(body, packBits([fcsSpec]))

  const parts: [LayerId, FieldSpec[], number][] = [
    ['eth', ethSpecs, ethBytes.length],
    ['ip', ipSpecs, ipBytes.length],
    ['udp', udpSpecs, udpBytes.length],
    ['ntp', ntpSpecs, ntpBytes.length],
  ]
  const layers = parts.reduce<Layer[]>((acc, [id, specs, len]) => {
    const prev = acc[acc.length - 1]
    const byteOffset = prev ? prev.byteOffset + prev.byteLength : 0
    return [
      ...acc,
      {
        id,
        title: LAYER_TITLE[id],
        fields: place(id, specs, byteOffset * 8),
        byteOffset,
        byteLength: len,
      },
    ]
  }, [])
  const [fcs] = place('eth', [fcsSpec], body.length * 8)

  return {
    direction,
    ipVersion,
    bytes,
    layers,
    fcs,
    fields: [...layers.flatMap((l) => l.fields), fcs],
  }
}

/** バイト i に 1 bit でも掛かっているフィールド (LI / VN / Mode のように 1 byte に複数あり得る) */
export const fieldsAtByte = (frame: Frame, i: number): Field[] =>
  frame.fields.filter(
    (f) => f.bitOffset < (i + 1) * 8 && f.bitOffset + f.bits > i * 8
  )

export const byteRange = (f: Field): [number, number] => [
  Math.floor(f.bitOffset / 8),
  Math.ceil((f.bitOffset + f.bits) / 8),
]

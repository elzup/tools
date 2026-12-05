import {
  concat,
  internetChecksum,
  ipv4ToBigInt,
  ipv6ToBigInt,
  packBits,
} from './bytes'
import type { Endpoints } from './hosts'
import {
  ETHER_TYPE,
  IP_PROTO,
  type MacPair,
  ipv4Fields,
  ipv6Fields,
  udpFields,
} from './netFields'
import { type TcpSegment, tcpFields } from './tcpFields'
import type { FieldSpec, IpVersion, LayerId } from './types'

/** 1 つの層。フレームの中での位置は buildFrame が決める */
export type Part = {
  id: LayerId
  title: string
  osi: string
  specs: FieldSpec[]
}

/** ある層の中身として運ぶ、上の層の並び */
export type Stack = { mac: MacPair; etherType: number; parts: Part[] }

export const part = (
  id: LayerId,
  title: string,
  osi: string,
  specs: FieldSpec[]
): Part => ({ id, title, osi, specs })

export const partsBytes = (parts: Part[]) =>
  concat(...parts.map((p) => packBits(p.specs)))

/** チェックサム欄を 0 にして組み、計算した値を入れて組み直す */
const withChecksum = (
  build: (sum: number) => FieldSpec[],
  cover: (draft: Uint8Array) => Uint8Array
): FieldSpec[] => build(internetChecksum(cover(packBits(build(0)))))

const pseudoHeader = (
  ipv: IpVersion,
  ep: Endpoints,
  proto: number,
  length: number
) =>
  ipv === 4
    ? packBits([
        { bits: 32, value: ipv4ToBigInt(ep.srcIp) },
        { bits: 32, value: ipv4ToBigInt(ep.dstIp) },
        { bits: 8, value: 0n },
        { bits: 8, value: BigInt(proto) },
        { bits: 16, value: BigInt(length) },
      ])
    : packBits([
        { bits: 128, value: ipv6ToBigInt(ep.srcIp) },
        { bits: 128, value: ipv6ToBigInt(ep.dstIp) },
        { bits: 32, value: BigInt(length) },
        { bits: 24, value: 0n },
        { bits: 8, value: BigInt(proto) },
      ])

/** 擬似ヘッダ + 自分のヘッダ + 中身 を覆うチェックサムを入れた層を作る */
const transport = (
  ipv: IpVersion,
  ep: Endpoints,
  proto: number,
  build: (sum: number) => FieldSpec[],
  inner: Part[],
  hasPseudo = true
) => {
  const payload = partsBytes(inner)
  const length = packBits(build(0)).length + payload.length
  return withChecksum(build, (draft) =>
    hasPseudo
      ? concat(pseudoHeader(ipv, ep, proto, length), draft, payload)
      : concat(draft, payload)
  )
}

export const udpOver = (
  ipv: IpVersion,
  ep: Endpoints,
  inner: Part[],
  isChecksumOmitted = false
): Part[] => {
  const length = 8 + partsBytes(inner).length
  const specs = isChecksumOmitted
    ? udpFields(ep, length, 0)
    : transport(
        ipv,
        ep,
        IP_PROTO.udp,
        // 計算結果が 0 のときは「チェックサム無し」と区別するため 0xFFFF を送る (RFC 768)
        (sum) => udpFields(ep, length, sum === 0 ? 0xffff : sum),
        inner
      )
  return [part('udp', 'UDP', 'L4', specs), ...inner]
}

export const tcpOver = (
  ipv: IpVersion,
  ep: Endpoints,
  seg: TcpSegment,
  inner: Part[]
): Part[] => [
  part(
    'tcp',
    'TCP',
    'L4',
    transport(ipv, ep, IP_PROTO.tcp, (sum) => tcpFields(ep, seg, sum), inner)
  ),
  ...inner,
]

export const icmpProto = (ipv: IpVersion) =>
  ipv === 4 ? IP_PROTO.icmp : IP_PROTO.icmpv6

/** ICMP は IPv4 では擬似ヘッダを含めず、ICMPv6 では含めて計算する */
export const icmpOver = (
  ipv: IpVersion,
  ep: Endpoints,
  build: (sum: number) => FieldSpec[],
  inner: Part[] = [],
  { id = 'icmp', title }: { id?: LayerId; title?: string } = {}
): Part[] => [
  part(
    id,
    title ?? (ipv === 4 ? 'ICMP' : 'ICMPv6'),
    'L3',
    transport(ipv, ep, icmpProto(ipv), build, inner, ipv === 6)
  ),
  ...inner,
]

export const ipOver = (
  ipv: IpVersion,
  ep: Endpoints,
  proto: number,
  inner: Part[],
  { id = 'ip', title }: { id?: LayerId; title?: string } = {}
): Part[] => {
  const payload = partsBytes(inner).length
  const specs =
    ipv === 4
      ? withChecksum(
          (sum) => ipv4Fields(ep, proto, payload, sum),
          (draft) => draft
        )
      : ipv6Fields(ep, proto, payload)
  return [part(id, title ?? `IPv${ipv}`, 'L3', specs), ...inner]
}

export const ipStack = (
  ipv: IpVersion,
  ep: Endpoints,
  proto: number,
  upper: Part[]
): Stack => ({
  mac: { src: ep.srcMac, dst: ep.dstMac },
  etherType: ipv === 4 ? ETHER_TYPE.ipv4 : ETHER_TYPE.ipv6,
  parts: ipOver(ipv, ep, proto, upper),
})

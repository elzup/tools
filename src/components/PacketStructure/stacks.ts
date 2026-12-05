import { arpFields, arpMacs } from './arpFields'
import { DHCP_PORT, dhcpFields } from './dhcpFields'
import { dnsFields } from './dnsFields'
import { HOST, INITIAL_TTL, SERVERS, endpoints, type Endpoints } from './hosts'
import { HTTP_REQUEST_BYTES, httpFields } from './httpFields'
import { icmpFields } from './icmpFields'
import { multicastMac, ndpFields, solicitedNode } from './ndpFields'
import { ETHER_TYPE, IP_PROTO } from './netFields'
import { ntpFields } from './ntpFields'
import { PROTOCOLS } from './protocols'
import { dataSegment, handshakeSegment } from './tcpFields'
import { type Clock, computeTimes } from './timing'
import { TLS_CLIENT_HELLO_BYTES, tlsFields } from './tlsFields'
import {
  OVERLAY,
  VXLAN_PORT,
  VXLAN_SRC_PORT,
  innerEthFields,
  timeExceededFields,
  vxlanFields,
} from './tunnelFields'
import type { Direction, IpVersion, Protocol } from './types'
import {
  type Part,
  type Stack,
  icmpOver,
  icmpProto,
  ipOver,
  ipStack,
  part,
  tcpOver,
  udpOver,
} from './wrap'

export type StackInput = {
  step: number
  ipv: IpVersion
  clock: Clock
  isFromClient: boolean
  dir: Direction
}

const ntp = ({ step, ipv, clock, isFromClient, dir }: StackInput) => {
  const ep = endpoints(SERVERS.ntp, isFromClient, ipv, step)
  const app = part('ntp', 'NTP', 'L7', ntpFields(dir, computeTimes(clock)))
  return ipStack(ipv, ep, IP_PROTO.udp, udpOver(ipv, ep, [app]))
}

const dns = ({ step, ipv, isFromClient, dir }: StackInput) => {
  const ep = endpoints(SERVERS.dns, isFromClient, ipv, step)
  const app = part('dns', 'DNS', 'L7', dnsFields(dir))
  return ipStack(ipv, ep, IP_PROTO.udp, udpOver(ipv, ep, [app]))
}

/** アドレスを借りる前のクライアントは 0.0.0.0 から全員宛てに送る。サーバーは借りる予定のアドレスへ直接返す */
const dhcp = ({ step, isFromClient }: StackInput) => {
  const base = endpoints(SERVERS.dhcp, isFromClient, 4, step)
  const ep: Endpoints = isFromClient
    ? {
        ...base,
        srcIp: '0.0.0.0',
        dstIp: '255.255.255.255',
        dstMac: HOST.broadcastMac,
        srcPort: DHCP_PORT.client,
        dstPort: DHCP_PORT.server,
      }
    : { ...base, srcPort: DHCP_PORT.server, dstPort: DHCP_PORT.client }
  const app = part('dhcp', 'DHCP', 'L7', dhcpFields(step))
  return ipStack(4, ep, IP_PROTO.udp, udpOver(4, ep, [app]))
}

/** 仮想マシン A ↔ B の ping を、外側の VTEP 同士が UDP に包んで運ぶ */
const overlayFrame = (isFromA: boolean, dir: Direction): Part[] => {
  const ep: Endpoints = {
    srcMac: isFromA ? OVERLAY.macA : OVERLAY.macB,
    dstMac: isFromA ? OVERLAY.macB : OVERLAY.macA,
    srcIp: isFromA ? OVERLAY.ipA : OVERLAY.ipB,
    dstIp: isFromA ? OVERLAY.ipB : OVERLAY.ipA,
    srcPort: 0,
    dstPort: 0,
    serverPort: 0,
    service: 'ping',
    // 2 台は同じ仮想スイッチにいるので、どちら向きも減らずに届く
    ttl: INITIAL_TTL,
    ipId: isFromA ? 0x51e0 : 0x7a13,
    flowLabel: 0,
  }
  const icmp = icmpOver(4, ep, (sum) => icmpFields(dir, 4, sum), [], {
    id: 'in-icmp',
    title: '内側 ICMP',
  })
  return [
    part('in-eth', '内側 Eth', 'L2', innerEthFields(ep.srcMac, ep.dstMac)),
    ...ipOver(4, ep, IP_PROTO.icmp, icmp, { id: 'in-ip', title: '内側 IPv4' }),
  ]
}

const vxlan = ({ step, ipv, isFromClient, dir }: StackInput) => {
  const ep: Endpoints = {
    ...endpoints(SERVERS.vxlan, isFromClient, ipv, step),
    srcPort: VXLAN_SRC_PORT[dir],
    dstPort: VXLAN_PORT,
  }
  const tunnel = part('vxlan', 'VXLAN', 'トンネル', vxlanFields())
  // Linux も RFC 7348 も、IPv4 の外側 UDP はチェックサムを 0 (省略) で送る
  return ipStack(
    ipv,
    ep,
    IP_PROTO.udp,
    udpOver(ipv, ep, [tunnel, ...overlayFrame(isFromClient, dir)], ipv === 4)
  )
}

const tcp = ({ step, ipv, isFromClient }: StackInput) => {
  const ep = endpoints(SERVERS.https, isFromClient, ipv, step)
  return ipStack(
    ipv,
    ep,
    IP_PROTO.tcp,
    tcpOver(ipv, ep, handshakeSegment(step, ipv), [])
  )
}

const http = ({ step, ipv, isFromClient, dir }: StackInput) => {
  const ep = endpoints(SERVERS.http, isFromClient, ipv, step)
  const app = part('http', 'HTTP/1.1', 'L7', httpFields(dir))
  const seg = dataSegment(isFromClient, HTTP_REQUEST_BYTES)
  return ipStack(ipv, ep, IP_PROTO.tcp, tcpOver(ipv, ep, seg, [app]))
}

const tls = ({ step, ipv, isFromClient, dir }: StackInput) => {
  const ep = endpoints(SERVERS.https, isFromClient, ipv, step)
  const app = part('tls', 'TLS', 'L7', tlsFields(dir))
  const seg = dataSegment(isFromClient, TLS_CLIENT_HELLO_BYTES)
  return ipStack(ipv, ep, IP_PROTO.tcp, tcpOver(ipv, ep, seg, [app]))
}

const ping = ({ step, ipv, isFromClient, dir }: StackInput) => {
  const ep = endpoints(SERVERS.ping, isFromClient, ipv, step)
  return ipStack(
    ipv,
    ep,
    icmpProto(ipv),
    icmpOver(ipv, ep, (sum) => icmpFields(dir, ipv, sum))
  )
}

/** TTL=1 の探りが最初のルーターで捨てられ、その先頭を引用した Time Exceeded が返る */
const trace = ({ ipv, isFromClient }: StackInput): Stack => {
  const probeEp = { ...endpoints(SERVERS.ping, true, ipv), ttl: 1 }
  const echo = (sum: number) => icmpFields('request', ipv, sum)
  if (isFromClient) {
    return ipStack(ipv, probeEp, icmpProto(ipv), icmpOver(ipv, probeEp, echo))
  }
  const [quotedIp, quotedIcmp] = ipOver(
    ipv,
    probeEp,
    icmpProto(ipv),
    icmpOver(ipv, probeEp, echo, [], { id: 'q-icmp' }),
    { id: 'q-ip', title: `引用 IPv${ipv}` }
  )
  // IPv4 は RFC 792 の最低限 (IP ヘッダ + 先頭 8 byte)、IPv6 は 1280 byte に収まるだけ丸ごと引用する (RFC 4443)
  const quote = [
    quotedIp,
    ipv === 4
      ? {
          ...quotedIcmp,
          title: '引用 ICMP',
          specs: quotedIcmp.specs.slice(0, 5),
        }
      : { ...quotedIcmp, title: '引用 ICMPv6' },
  ]
  const ep = endpoints(SERVERS.router, false, ipv, 1)
  return ipStack(
    ipv,
    ep,
    icmpProto(ipv),
    icmpOver(ipv, ep, (sum) => timeExceededFields(ipv, sum), quote)
  )
}

// NDP は Hop Limit 255 固定。カーネルが送るので Flow Label は付けない
const NDP_HOP_LIMIT = 255

const ndp = ({ isFromClient, dir }: StackInput) => {
  const base = endpoints(SERVERS.router, isFromClient, 6, isFromClient ? 0 : 1)
  const target = solicitedNode(HOST.gatewayLinkLocal)
  const ep: Endpoints = isFromClient
    ? {
        ...base,
        srcIp: HOST.clientLinkLocal,
        dstIp: target,
        dstMac: multicastMac(target),
        ttl: NDP_HOP_LIMIT,
        flowLabel: 0,
      }
    : {
        ...base,
        srcIp: HOST.gatewayLinkLocal,
        dstIp: HOST.clientLinkLocal,
        ttl: NDP_HOP_LIMIT,
        flowLabel: 0,
      }
  return ipStack(
    6,
    ep,
    IP_PROTO.icmpv6,
    icmpOver(6, ep, (sum) => ndpFields(dir, sum), [], { title: 'ICMPv6 (NDP)' })
  )
}

const arp = ({ dir }: StackInput): Stack => ({
  mac: arpMacs(dir),
  etherType: ETHER_TYPE.arp,
  parts: [part('arp', 'ARP', 'L2.5', arpFields(dir))],
})

const STACKS: Record<Protocol, (input: StackInput) => Stack> = {
  ntp,
  dns,
  dhcp,
  vxlan,
  tcp,
  http,
  tls,
  icmp: ping,
  trace,
  ndp,
  arp,
}

export const buildStack = (
  protocol: Protocol,
  step: number,
  ipv: IpVersion,
  clock: Clock
): Stack => {
  const isFromClient = PROTOCOLS[protocol].steps[step].from === 'client'
  return STACKS[protocol]({
    step,
    ipv,
    clock,
    isFromClient,
    dir: isFromClient ? 'request' : 'response',
  })
}

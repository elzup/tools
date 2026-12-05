import type { IpVersion } from './types'

// アドレスはすべて文書用の予約範囲 (RFC 5737 / RFC 3849) とローカル管理 MAC
export const HOST = {
  clientMac: '02:00:5e:10:00:0a',
  gatewayMac: '02:00:5e:10:00:01',
  broadcastMac: 'ff:ff:ff:ff:ff:ff',
  clientV4: '192.0.2.10',
  gatewayV4: '192.0.2.1',
  clientV6: '2001:db8:1::10',
  gatewayV6: '2001:db8:1::1',
  // MAC 02:00:5e:10:00:0a から EUI-64 で作ったリンクローカル (U/L ビットを反転し、真ん中に ff:fe を挟む)
  clientLinkLocal: 'fe80::5eff:fe10:a',
  gatewayLinkLocal: 'fe80::1',
  // Linux の一時ポート範囲 (32768〜60999) の中の値
  clientPort: 50_123,
} as const

export type Server = {
  v4: string
  v6: string
  port: number
  service: string
  /** クライアントから何ホップ先か。応答の TTL がこの分だけ減って届く */
  hops: number
}

// 応答はサーバーから 11 ホップ先のクライアントで受け取った時点の値として描く
export const HOPS = 11
export const INITIAL_TTL = 64

/** 遠くの相手は別ネットワークに置く (宛先 MAC がゲートウェイになる形を見せるため) */
export const SERVERS = {
  ntp: {
    v4: '203.0.113.123',
    v6: '2001:db8:ffff::123',
    port: 123,
    service: 'NTP',
    hops: HOPS,
  },
  dns: {
    v4: '203.0.113.53',
    v6: '2001:db8:ffff::53',
    port: 53,
    service: 'DNS',
    hops: HOPS,
  },
  https: {
    v4: '203.0.113.80',
    v6: '2001:db8:ffff::80',
    port: 443,
    service: 'HTTPS',
    hops: HOPS,
  },
  http: {
    v4: '203.0.113.80',
    v6: '2001:db8:ffff::80',
    port: 80,
    service: 'HTTP',
    hops: HOPS,
  },
  ping: {
    v4: '203.0.113.7',
    v6: '2001:db8:ffff::7',
    port: 0,
    service: 'ping',
    hops: HOPS,
  },
  vxlan: {
    v4: '203.0.113.47',
    v6: '2001:db8:ffff::47',
    port: 4789,
    service: 'VXLAN',
    hops: HOPS,
  },
  // 同じリンク上のゲートウェイが DHCP サーバーと最初のルーターを兼ねる
  dhcp: {
    v4: HOST.gatewayV4,
    v6: HOST.gatewayV6,
    port: 67,
    service: 'DHCP',
    hops: 0,
  },
  router: {
    v4: HOST.gatewayV4,
    v6: HOST.gatewayV6,
    port: 0,
    service: 'ルーター',
    hops: 0,
  },
} satisfies Record<string, Server>

export type Endpoints = {
  srcMac: string
  dstMac: string
  srcIp: string
  dstIp: string
  srcPort: number
  dstPort: number
  /** サーバー側の待ち受けポート (向きによって送信元にも宛先にもなる) */
  serverPort: number
  service: string
  ttl: number
  ipId: number
  flowLabel: number
}

/** クライアントと相手の 1 通ぶんの宛先。step は何通目か (IP の Identification を変えるのに使う) */
export const endpoints = (
  server: Server,
  isFromClient: boolean,
  ipv: IpVersion,
  step = 0
): Endpoints => {
  const client = ipv === 4 ? HOST.clientV4 : HOST.clientV6
  const remote = ipv === 4 ? server.v4 : server.v6
  // 同じ側が 2 通目を送るとき (TCP の ACK、DHCP の Request) は Identification を 1 進める
  const round = Math.floor(step / 2)
  return {
    srcMac: isFromClient ? HOST.clientMac : HOST.gatewayMac,
    dstMac: isFromClient ? HOST.gatewayMac : HOST.clientMac,
    srcIp: isFromClient ? client : remote,
    dstIp: isFromClient ? remote : client,
    srcPort: isFromClient ? HOST.clientPort : server.port,
    dstPort: isFromClient ? server.port : HOST.clientPort,
    serverPort: server.port,
    service: server.service,
    ttl: isFromClient ? INITIAL_TTL : INITIAL_TTL - server.hops,
    ipId: (isFromClient ? 0x3f2a : 0x9c41) + round,
    flowLabel: isFromClient ? 0x8f2e1 : 0x3b7d0,
  }
}

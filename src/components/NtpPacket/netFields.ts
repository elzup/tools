import { ipv4ToBigInt, ipv6ToBigInt, macToBigInt, toHex } from './bytes'
import type { Direction, FieldSpec, IpVersion } from './types'

export const NTP_PORT = 123

// アドレスはすべて文書用の予約範囲 (RFC 5737 / RFC 3849) とローカル管理 MAC
const HOST = {
  clientMac: '02:00:5e:10:00:0a',
  gatewayMac: '02:00:5e:10:00:01',
  clientV4: '192.0.2.10',
  serverV4: '203.0.113.123',
  clientV6: '2001:db8:1::10',
  serverV6: '2001:db8:ffff::123',
  clientPort: 50_123,
} as const

// 応答はサーバーから 11 ホップ先のクライアントで受け取った時点の値として描く
const HOPS = 11
const INITIAL_TTL = 64

export type Endpoints = {
  srcMac: string
  dstMac: string
  srcIp: string
  dstIp: string
  srcPort: number
  dstPort: number
  ttl: number
  ipId: number
  flowLabel: number
}

export const endpoints = (dir: Direction, ipv: IpVersion): Endpoints => {
  const isReq = dir === 'request'
  const client = ipv === 4 ? HOST.clientV4 : HOST.clientV6
  const server = ipv === 4 ? HOST.serverV4 : HOST.serverV6
  return {
    srcMac: isReq ? HOST.clientMac : HOST.gatewayMac,
    dstMac: isReq ? HOST.gatewayMac : HOST.clientMac,
    srcIp: isReq ? client : server,
    dstIp: isReq ? server : client,
    srcPort: isReq ? HOST.clientPort : NTP_PORT,
    dstPort: isReq ? NTP_PORT : HOST.clientPort,
    ttl: isReq ? INITIAL_TTL : INITIAL_TTL - HOPS,
    ipId: isReq ? 0x3f2a : 0x9c41,
    flowLabel: isReq ? 0x8f2e1 : 0x3b7d0,
  }
}

const hex = (v: number, width: number) => `0x${toHex(v, width).toUpperCase()}`

export const ethFields = (ep: Endpoints, ipv: IpVersion): FieldSpec[] => [
  {
    key: 'dst',
    name: 'Destination MAC',
    bits: 48,
    value: macToBigInt(ep.dstMac),
    show: ep.dstMac,
    desc: '次に受け取る機器の MAC アドレス。NTP サーバーは別ネットワークにあるので、送信時はデフォルトゲートウェイ (ルーター) の MAC になる。IP アドレスから ARP / NDP で引く。',
  },
  {
    key: 'src',
    name: 'Source MAC',
    bits: 48,
    value: macToBigInt(ep.srcMac),
    show: ep.srcMac,
    desc: '送り出した NIC の MAC アドレス。ルーターを 1 つ越えるたびに宛先・送信元とも付け替わる (L2 はリンク 1 本ぶんの配送)。',
  },
  {
    key: 'type',
    name: 'EtherType',
    bits: 16,
    value: ipv === 4 ? 0x0800n : 0x86ddn,
    show: ipv === 4 ? '0x0800 IPv4' : '0x86DD IPv6',
    desc: '中身のプロトコル。0x0800 = IPv4、0x86DD = IPv6、0x0806 = ARP。VLAN を使うとこの手前に 4 byte の 802.1Q タグ (0x8100) が挟まる。',
  },
]

export const fcsField = (crc: number): FieldSpec => {
  // FCS は CRC-32 の値を下位バイトから送る。packBits は上位から詰めるので並びを反転しておく
  const le =
    ((crc & 0xff) << 24) |
    (((crc >>> 8) & 0xff) << 16) |
    (((crc >>> 16) & 0xff) << 8) |
    ((crc >>> 24) & 0xff)
  return {
    key: 'fcs',
    name: 'FCS',
    bits: 32,
    value: BigInt(le >>> 0),
    show: `CRC-32 ${hex(crc, 8)}`,
    desc: 'Frame Check Sequence。宛先 MAC からペイロード末尾までの CRC-32。値の下位バイトから送るので、バイト列では逆順に見える。受信 NIC が検査して捨てるため、キャプチャには通常出てこない。',
  }
}

export const ipv4Fields = (
  ep: Endpoints,
  totalLength: number,
  checksum: number
): FieldSpec[] => [
  {
    key: 'ver',
    name: 'Version',
    bits: 4,
    value: 4n,
    show: '4',
    desc: 'IP のバージョン。先頭 4bit で v4 / v6 を見分ける。',
  },
  {
    key: 'ihl',
    name: 'IHL',
    bits: 4,
    value: 5n,
    show: '5 (20 byte)',
    desc: 'ヘッダ長を 32bit 語の数で表す。オプション無しなら 5 = 20 byte、最大 15 = 60 byte。',
  },
  {
    key: 'dscp',
    name: 'DSCP',
    bits: 6,
    value: 0n,
    show: '0',
    desc: '優先制御のクラス。0 はベストエフォート。chrony などは設定で EF (46) を付けられる。',
  },
  {
    key: 'ecn',
    name: 'ECN',
    bits: 2,
    value: 0n,
    show: '0',
    desc: '輻輳通知。UDP の NTP では通常使わない。',
  },
  {
    key: 'len',
    name: 'Total Length',
    bits: 16,
    value: BigInt(totalLength),
    show: `${totalLength}`,
    desc: 'IP ヘッダ + ペイロードのバイト数。ここでは 20 + UDP 8 + NTP 48 = 76。',
  },
  {
    key: 'id',
    name: 'Identification',
    bits: 16,
    value: BigInt(ep.ipId),
    show: hex(ep.ipId, 4),
    desc: '断片化したときに元の 1 パケットを組み立て直すための番号。DF が立っていれば実質使われない。',
  },
  {
    key: 'flags',
    name: 'Flags',
    bits: 3,
    value: 0b010n,
    show: 'DF',
    desc: "3bit で [予約, DF, MF]。DF (Don't Fragment) = 途中で分割させない。MF = 後ろに断片が続く。",
  },
  {
    key: 'frag',
    name: 'Fragment Offset',
    bits: 13,
    value: 0n,
    show: '0',
    desc: '断片が元パケットのどこから始まるか (8 byte 単位)。分割していなければ 0。',
  },
  {
    key: 'ttl',
    name: 'TTL',
    bits: 8,
    value: BigInt(ep.ttl),
    show: `${ep.ttl}`,
    desc: `ルーターを 1 つ越えるごとに 1 減り、0 で捨てられる。送信時は ${INITIAL_TTL} (Linux の既定)。応答は ${HOPS} ホップ越えて届いた時点の値。`,
  },
  {
    key: 'proto',
    name: 'Protocol',
    bits: 8,
    value: 17n,
    show: '17 UDP',
    desc: '中身のプロトコル番号。6 = TCP、17 = UDP、1 = ICMP。',
  },
  {
    key: 'csum',
    name: 'Header Checksum',
    bits: 16,
    value: BigInt(checksum),
    show: hex(checksum, 4),
    desc: 'IP ヘッダ 20 byte だけの 1 の補数和チェックサム (中身は見ない)。TTL が毎ホップ変わるので、ルーターごとに計算し直される。',
  },
  {
    key: 'src',
    name: 'Source Address',
    bits: 32,
    value: ipv4ToBigInt(ep.srcIp),
    show: ep.srcIp,
    desc: '送信元 IP。NAT を通ると書き換わる (このとき UDP チェックサムも直される)。',
  },
  {
    key: 'dst',
    name: 'Destination Address',
    bits: 32,
    value: ipv4ToBigInt(ep.dstIp),
    show: ep.dstIp,
    desc: '宛先 IP。MAC と違い、経路の端から端まで変わらない。',
  },
]

export const ipv6Fields = (
  ep: Endpoints,
  payloadLength: number
): FieldSpec[] => [
  {
    key: 'ver',
    name: 'Version',
    bits: 4,
    value: 6n,
    show: '6',
    desc: 'IP のバージョン。',
  },
  {
    key: 'tc',
    name: 'Traffic Class',
    bits: 8,
    value: 0n,
    show: '0',
    desc: 'IPv4 の DSCP + ECN に相当する 8bit。',
  },
  {
    key: 'flow',
    name: 'Flow Label',
    bits: 20,
    value: BigInt(ep.flowLabel),
    show: hex(ep.flowLabel, 5),
    desc: '同じ通信の流れを示す 20bit。ルーターが負荷分散で同じ経路に載せるために使う。Linux は既定で自動生成する。',
  },
  {
    key: 'plen',
    name: 'Payload Length',
    bits: 16,
    value: BigInt(payloadLength),
    show: `${payloadLength}`,
    desc: 'ヘッダ (固定 40 byte) を除いたバイト数。IPv4 の Total Length と違いヘッダを含まない。UDP 8 + NTP 48 = 56。',
  },
  {
    key: 'next',
    name: 'Next Header',
    bits: 8,
    value: 17n,
    show: '17 UDP',
    desc: '次に続くヘッダの種類。拡張ヘッダがあればそれを指し、チェーンの最後が UDP (17) になる。',
  },
  {
    key: 'hop',
    name: 'Hop Limit',
    bits: 8,
    value: BigInt(ep.ttl),
    show: `${ep.ttl}`,
    desc: 'IPv4 の TTL と同じ役割。IPv6 にはヘッダチェックサムが無いので、ルーターは減らすだけで済む。',
  },
  {
    key: 'src',
    name: 'Source Address',
    bits: 128,
    value: ipv6ToBigInt(ep.srcIp),
    show: ep.srcIp,
    desc: '送信元 IPv6 アドレス (128bit)。',
  },
  {
    key: 'dst',
    name: 'Destination Address',
    bits: 128,
    value: ipv6ToBigInt(ep.dstIp),
    show: ep.dstIp,
    desc: '宛先 IPv6 アドレス (128bit)。',
  },
]

export const udpFields = (
  ep: Endpoints,
  length: number,
  checksum: number
): FieldSpec[] => [
  {
    key: 'sport',
    name: 'Source Port',
    bits: 16,
    value: BigInt(ep.srcPort),
    show: `${ep.srcPort}`,
    desc: 'クライアントは空いている一時ポートから送るのが普通 (ntpd は 123 から送る)。サーバーの応答は 123 から。',
  },
  {
    key: 'dport',
    name: 'Destination Port',
    bits: 16,
    value: BigInt(ep.dstPort),
    show: `${ep.dstPort}`,
    desc: 'NTP は UDP 123 番。',
  },
  {
    key: 'len',
    name: 'Length',
    bits: 16,
    value: BigInt(length),
    show: `${length}`,
    desc: 'UDP ヘッダ 8 byte + データのバイト数。',
  },
  {
    key: 'csum',
    name: 'Checksum',
    bits: 16,
    value: BigInt(checksum),
    show: `0x${toHex(checksum, 4).toUpperCase()}`,
    desc: '擬似ヘッダ (送信元・宛先 IP、プロトコル番号、UDP 長) + UDP ヘッダ + データの 1 の補数和。IPv4 では 0 で省略できるが、IPv6 では必須。',
  },
]

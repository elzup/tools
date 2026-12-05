import {
  bytesToBigInt,
  ipv4ToBigInt,
  ipv6ToBigInt,
  macToBigInt,
  toHex,
} from './bytes'
import { type Endpoints, HOST, INITIAL_TTL } from './hosts'
import type { FieldSpec } from './types'

export const hex = (v: number, width: number) =>
  `0x${toHex(v, width).toUpperCase()}`

export const ETHER_TYPE = { ipv4: 0x0800, ipv6: 0x86dd, arp: 0x0806 } as const
export const IP_PROTO = { icmp: 1, tcp: 6, udp: 17, icmpv6: 58 } as const

const ETHER_TYPE_NAME: Record<number, string> = {
  [ETHER_TYPE.ipv4]: 'IPv4',
  [ETHER_TYPE.ipv6]: 'IPv6',
  [ETHER_TYPE.arp]: 'ARP',
}
const IP_PROTO_NAME: Record<number, string> = {
  [IP_PROTO.icmp]: 'ICMP',
  [IP_PROTO.tcp]: 'TCP',
  [IP_PROTO.udp]: 'UDP',
  [IP_PROTO.icmpv6]: 'ICMPv6',
}

export type MacPair = { src: string; dst: string }

const dstMacDesc = (mac: string) => {
  if (mac === HOST.broadcastMac)
    return 'ff:ff:ff:ff:ff:ff はブロードキャスト (同じリンクの全員宛て)。相手の MAC をまだ知らない ARP 要求や、IP をまだ持たない DHCP の最初の送信で使う。'
  if (mac.startsWith('33:33:'))
    return '33:33 で始まるのは IPv6 マルチキャスト用の MAC。下位 32bit に宛先 IPv6 アドレスの下位 32bit を写す。NIC は自分に関係するアドレスの分だけ受け取るので、ブロードキャストのように全員を起こさない。'
  return '次に受け取る機器の MAC アドレス。相手が別ネットワークにいるときは、送信時はデフォルトゲートウェイ (ルーター) の MAC になる。IP アドレスから ARP / NDP で引く。'
}

/** TTL / Hop Limit の値がなぜその値なのか */
const ttlDesc = (ttl: number) => {
  if (ttl === 1)
    return 'traceroute の探りなので 1 で送る。最初のルーターで 0 になって捨てられ、そのルーターが Time Exceeded を返してくる。'
  if (ttl === 255)
    return 'NDP は必ず 255 で送り、受け手は 255 のものだけ受け付ける。ルーターを 1 つでも越えると減るので、リンクの外から送られた偽物を弾ける。'
  if (ttl === INITIAL_TTL)
    return `送り出した時点の値 ${INITIAL_TTL} (Linux の既定)。ルーターを 1 つ越えるごとに 1 減り、0 で捨てられる。同じリンクの相手からはこの値のまま届く。`
  return `ルーターを 1 つ越えるごとに 1 減り、0 で捨てられる。${INITIAL_TTL} で送られ、${INITIAL_TTL - ttl} ホップ越えて届いた時点の値。`
}

export const ethFields = (mac: MacPair, etherType: number): FieldSpec[] => [
  {
    key: 'dst',
    name: 'Destination MAC',
    bits: 48,
    value: macToBigInt(mac.dst),
    show: mac.dst,
    desc: dstMacDesc(mac.dst),
  },
  {
    key: 'src',
    name: 'Source MAC',
    bits: 48,
    value: macToBigInt(mac.src),
    show: mac.src,
    desc: '送り出した NIC の MAC アドレス。ルーターを 1 つ越えるたびに宛先・送信元とも付け替わる (L2 はリンク 1 本ぶんの配送)。',
  },
  {
    key: 'type',
    name: 'EtherType',
    bits: 16,
    value: BigInt(etherType),
    show: `${hex(etherType, 4)} ${ETHER_TYPE_NAME[etherType] ?? ''}`,
    desc: '中身のプロトコル。0x0800 = IPv4、0x86DD = IPv6、0x0806 = ARP。VLAN を使うとこの手前に 4 byte の 802.1Q タグ (0x8100) が挟まる。',
  },
]

export const padField = (bytes: number): FieldSpec => ({
  key: 'pad',
  name: 'Padding',
  bits: bytes * 8,
  value: 0n,
  show: `00 × ${bytes}`,
  desc: 'Ethernet フレームは FCS 込みで最低 64 byte 必要なので、中身が 46 byte に満たないと送信側が 0 で埋める。中身の長さは上の層 (ARP なら固定長、IP なら Total Length) で分かるので、受け手は読み飛ばす。',
})

export const fcsField = (crc: number): FieldSpec => {
  // FCS は CRC-32 の値を下位バイトから送る。packBits は上位から詰めるので並びを反転しておく
  const le = Uint8Array.from([0, 8, 16, 24], (s) => (crc >>> s) & 0xff)
  return {
    key: 'fcs',
    name: 'FCS',
    bits: 32,
    value: bytesToBigInt(le),
    show: `CRC-32 ${hex(crc, 8)}`,
    desc: 'Frame Check Sequence。宛先 MAC から中身の末尾 (詰め物を含む) までの CRC-32。値の下位バイトから送るので、バイト列では逆順に見える。受信 NIC が検査して捨てるため、キャプチャには通常出てこない。',
  }
}

export const ipv4Fields = (
  ep: Endpoints,
  proto: number,
  payloadLength: number,
  checksum: number
): FieldSpec[] => {
  const total = 20 + payloadLength
  return [
    {
      key: 'ver',
      name: 'Version',
      abbr: 'Ver',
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
      desc: '優先制御のクラス。0 はベストエフォート。音声通話などは EF (46) を付ける。',
    },
    {
      key: 'ecn',
      name: 'ECN',
      bits: 2,
      value: 0n,
      show: '0',
      desc: '輻輳通知。対応した TCP 同士が経路の混雑を知らせ合うのに使う。',
    },
    {
      key: 'len',
      name: 'Total Length',
      bits: 16,
      value: BigInt(total),
      show: `${total}`,
      desc: `IP ヘッダ + 中身のバイト数。ここでは 20 + ${payloadLength} = ${total}。`,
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
      desc: ttlDesc(ep.ttl),
    },
    {
      key: 'proto',
      name: 'Protocol',
      bits: 8,
      value: BigInt(proto),
      show: `${proto} ${IP_PROTO_NAME[proto] ?? ''}`,
      desc: '中身のプロトコル番号。1 = ICMP、6 = TCP、17 = UDP。',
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
      desc:
        ep.srcIp === '0.0.0.0'
          ? '0.0.0.0 は「自分のアドレスはまだ無い」の意味。DHCP でアドレスを借りる前の端末が使う。'
          : '送信元 IP。NAT を通ると書き換わる (このとき TCP / UDP のチェックサムも直される)。',
    },
    {
      key: 'dst',
      name: 'Destination Address',
      bits: 32,
      value: ipv4ToBigInt(ep.dstIp),
      show: ep.dstIp,
      desc:
        ep.dstIp === '255.255.255.255'
          ? '255.255.255.255 は同じリンクの全員宛て (ルーターは越えない)。DHCP サーバーのアドレスをまだ知らないので、全員に向けて送る。'
          : '宛先 IP。MAC と違い、経路の端から端まで変わらない。',
    },
  ]
}

const v6AddrDesc = (addr: string, plain: string) => {
  if (addr.startsWith('fe80:'))
    return `${plain} fe80:: で始まるのはリンクローカル。同じリンクの中でだけ通じるアドレスで、どの端末も MAC などから自動で作って持つ。`
  if (addr.startsWith('ff02::1:ff'))
    return `${plain} ff02::1:ff の後ろに、探している相手のアドレスの下位 24bit を付けた要請ノードマルチキャスト。下位 24bit が同じ端末だけが受け取る。`
  return plain
}

export const ipv6Fields = (
  ep: Endpoints,
  nextHeader: number,
  payloadLength: number
): FieldSpec[] => [
  {
    key: 'ver',
    name: 'Version',
    abbr: 'Ver',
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
    desc: `ヘッダ (固定 40 byte) を除いたバイト数。IPv4 の Total Length と違いヘッダを含まない。ここでは ${payloadLength}。`,
  },
  {
    key: 'next',
    name: 'Next Header',
    bits: 8,
    value: BigInt(nextHeader),
    show: `${nextHeader} ${IP_PROTO_NAME[nextHeader] ?? ''}`,
    desc: '次に続くヘッダの種類 (IPv4 の Protocol に相当)。拡張ヘッダがあればそれを指し、チェーンの最後が TCP / UDP / ICMPv6 になる。',
  },
  {
    key: 'hop',
    name: 'Hop Limit',
    bits: 8,
    value: BigInt(ep.ttl),
    show: `${ep.ttl}`,
    desc: `IPv4 の TTL にあたる。${ttlDesc(ep.ttl)} IPv6 にはヘッダチェックサムが無いので、ルーターは減らすだけで済む。`,
  },
  {
    key: 'src',
    name: 'Source Address',
    bits: 128,
    value: ipv6ToBigInt(ep.srcIp),
    show: ep.srcIp,
    desc: v6AddrDesc(ep.srcIp, '送信元 IPv6 アドレス (128bit)。'),
  },
  {
    key: 'dst',
    name: 'Destination Address',
    bits: 128,
    value: ipv6ToBigInt(ep.dstIp),
    show: ep.dstIp,
    desc: v6AddrDesc(ep.dstIp, '宛先 IPv6 アドレス (128bit)。'),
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
    desc: 'クライアントは空いている一時ポートから送るのが普通。応答は宛先と送信元が入れ替わる。',
  },
  {
    key: 'dport',
    name: 'Destination Port',
    bits: 16,
    value: BigInt(ep.dstPort),
    show: `${ep.dstPort}`,
    desc: `宛先のポート。サーバー側は ${ep.service} の決まった番号で待ち受けている。`,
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
    show: hex(checksum, 4),
    desc: '擬似ヘッダ (送信元・宛先 IP、プロトコル番号、UDP 長) + UDP ヘッダ + データの 1 の補数和。IPv4 では 0 で省略できるが、IPv6 では必須。',
  },
]

import { bytesToBigInt, ipv4ToBigInt, macToBigInt } from './bytes'
import { HOST } from './hosts'
import { hex } from './netFields'
import type { FieldSpec } from './types'

export const DHCP_PORT = { client: 68, server: 67 } as const

// クライアントが選ぶ乱数。4 通とも同じ値になる
const XID = 0x5c3a91e7
const LEASE_SEC = 86_400
const SUBNET_MASK = '255.255.255.0'
const MAGIC_COOKIE = 0x63825363
// BOOTP (RFC 951) の最小メッセージ長。ISC dhclient / dhcpd などはこれに満たないと 0 で埋める
const BOOTP_MIN_BYTES = 300
// 固定部分 (op から file まで) の長さ
const FIXED_BYTES = 236

const MESSAGE_TYPES = [
  { code: 1, name: 'DHCPDISCOVER' },
  { code: 2, name: 'DHCPOFFER' },
  { code: 3, name: 'DHCPREQUEST' },
  { code: 5, name: 'DHCPACK' },
] as const

/** Option 55 で頼む設定。番号の後ろは表示用の名前 */
const REQUESTED: [number, string][] = [
  [1, 'サブネットマスク'],
  [3, 'ルーター'],
  [6, 'DNS サーバー'],
  [15, 'ドメイン名'],
  [42, 'NTP サーバー'],
  [119, 'ドメイン検索リスト'],
]

const ipBytes = (ip: string) => ip.split('.').map(Number)
const u32 = (v: number) => [
  (v >>> 24) & 0xff,
  (v >>> 16) & 0xff,
  (v >>> 8) & 0xff,
  v & 0xff,
]

/** 番号・長さ・値を並べた 1 つのオプション */
const option = (
  code: number,
  value: number[],
  name: string,
  show: string,
  desc: string
): FieldSpec => ({
  key: `opt${code}`,
  name: `Option ${code}: ${name}`,
  bits: (2 + value.length) * 8,
  value: bytesToBigInt(Uint8Array.from([code, value.length, ...value])),
  show: `${code} / ${value.length} / ${show}`,
  desc: `${desc} 先頭 1 byte が番号 (${code})、次の 1 byte が値の長さ。`,
})

const zeros = (key: string, name: string, bytes: number, desc: string) => ({
  key,
  name,
  bits: bytes * 8,
  value: 0n,
  show: `00 × ${bytes}`,
  desc,
})

const addr = (key: string, name: string, ip: string, desc: string) => ({
  key,
  name,
  bits: 32,
  value: ipv4ToBigInt(ip),
  show: ip,
  desc,
})

const optionsFor = (step: number): FieldSpec[] => {
  const type = MESSAGE_TYPES[step]
  const msgType = option(
    53,
    [type.code],
    'Message Type',
    `${type.code} = ${type.name}`,
    'DHCP のメッセージの種類。1 Discover (探す) → 2 Offer (提示) → 3 Request (これをください) → 5 ACK (確定) の順に進む。断るときは 6 NAK。'
  )
  const prl = option(
    55,
    REQUESTED.map(([code]) => code),
    'Parameter Request List',
    REQUESTED.map(([code]) => code).join(', '),
    `一緒に教えてほしい設定の番号の一覧 (${REQUESTED.map(([c, n]) => `${c} ${n}`).join('、')})。`
  )
  const serverId = option(
    54,
    ipBytes(HOST.gatewayV4),
    'Server Identifier',
    HOST.gatewayV4,
    'どの DHCP サーバーの提示か。サーバーが複数いても、Request でこの値を返すことで 1 台を選んだことが全員に伝わる。'
  )
  if (step === 0) return [msgType, prl]
  if (step === 2)
    return [
      msgType,
      option(
        50,
        ipBytes(HOST.clientV4),
        'Requested IP',
        HOST.clientV4,
        'Offer で提示されたアドレスを「これをください」と指定する。この時点ではまだ自分のアドレスとして使えないので、IP ヘッダの送信元は 0.0.0.0 のまま。'
      ),
      serverId,
      prl,
    ]
  return [
    msgType,
    serverId,
    option(
      51,
      u32(LEASE_SEC),
      'Lease Time',
      `${LEASE_SEC} 秒 (1 日)`,
      '貸出期間。半分過ぎた頃にクライアントが同じサーバーへ直接 Request を送って延長する。'
    ),
    option(
      1,
      ipBytes(SUBNET_MASK),
      'Subnet Mask',
      SUBNET_MASK,
      'どこまでが同じリンク (直接届く範囲) か。ここでは 192.0.2.0〜192.0.2.255。'
    ),
    option(
      3,
      ipBytes(HOST.gatewayV4),
      'Router',
      HOST.gatewayV4,
      'デフォルトゲートウェイ。リンクの外宛てのパケットはここへ渡す。'
    ),
    option(
      6,
      ipBytes(HOST.gatewayV4),
      'DNS Server',
      HOST.gatewayV4,
      '名前を引くときに問い合わせる DNS サーバー。家庭用ルーターは自分自身を配ることが多い。'
    ),
  ]
}

export const dhcpFields = (step: number): FieldSpec[] => {
  const isFromClient = step % 2 === 0
  const yiaddr = isFromClient ? '0.0.0.0' : HOST.clientV4
  const options = [
    {
      key: 'cookie',
      name: 'Magic Cookie',
      bits: 32,
      value: BigInt(MAGIC_COOKIE),
      show: `${hex(MAGIC_COOKIE, 8)} (99.130.83.99)`,
      desc: 'ここから後ろが DHCP のオプションだという印。古い BOOTP と DHCP を見分ける。',
    },
    ...optionsFor(step),
    {
      key: 'end',
      name: 'Option 255: End',
      bits: 8,
      value: 255n,
      show: '255',
      desc: 'オプションの終わり。長さの byte は付かない。',
    },
  ]
  const used = FIXED_BYTES + options.reduce((s, o) => s + o.bits / 8, 0)
  const padBytes = Math.max(0, BOOTP_MIN_BYTES - used)
  return [
    {
      key: 'op',
      name: 'Op',
      bits: 8,
      value: isFromClient ? 1n : 2n,
      show: isFromClient ? '1 BOOTREQUEST' : '2 BOOTREPLY',
      desc: 'クライアント発は 1 (要求)、サーバー発は 2 (応答)。Discover か Request かといった DHCP の種類はここではなく、後ろの Option 53 で表す。',
    },
    {
      key: 'htype',
      name: 'Hardware Type',
      abbr: 'HType',
      bits: 8,
      value: 1n,
      show: '1 Ethernet',
      desc: 'リンク層の種類。1 = Ethernet (ARP と同じ番号)。',
    },
    {
      key: 'hlen',
      name: 'Hardware Length',
      abbr: 'HLen',
      bits: 8,
      value: 6n,
      show: '6',
      desc: 'MAC アドレスの長さ (byte)。',
    },
    {
      key: 'hops',
      name: 'Hops',
      bits: 8,
      value: 0n,
      show: '0',
      desc: 'リレー (別ネットワークの DHCP サーバーへ中継する機器) を通るたびに 1 増える。同じリンクにサーバーがいれば 0。',
    },
    {
      key: 'xid',
      name: 'Transaction ID',
      bits: 32,
      value: BigInt(XID),
      show: hex(XID, 8),
      desc: 'クライアントが選ぶ乱数。4 通とも同じ値で、どのやり取りへの返事かを結び付ける (まだ IP もポートも当てにならないため)。',
    },
    {
      key: 'secs',
      name: 'Seconds',
      bits: 16,
      value: 0n,
      show: '0',
      desc: 'アドレス取得を始めてからの秒数。長く待っている端末を優先するのに使える。',
    },
    {
      key: 'bflag',
      name: 'Broadcast Flag',
      abbr: 'B',
      bits: 1,
      value: 0n,
      show: '0',
      desc: '1 にすると、サーバーは返事もブロードキャストで送る (IP を受け取る前のパケットを受け付けられない端末向け)。0 なら Offer / ACK はクライアントの MAC 宛てに直接届く。',
    },
    {
      key: 'flagsrsv',
      name: 'Flags (予約)',
      bits: 15,
      value: 0n,
      show: '0',
      desc: '予約。0 で送る。',
    },
    addr(
      'ciaddr',
      'Client IP (ciaddr)',
      '0.0.0.0',
      'すでに使っている IP。貸出の延長で入れる。最初の取得では 0。'
    ),
    addr(
      'yiaddr',
      'Your IP (yiaddr)',
      yiaddr,
      isFromClient
        ? 'サーバーが貸し出す IP を入れる欄。クライアント発のメッセージでは 0。'
        : 'サーバーが貸し出す IP。Offer で提示し、ACK で確定する。クライアントはこれを受けて初めて自分のアドレスを名乗れる。'
    ),
    addr(
      'siaddr',
      'Server IP (siaddr)',
      '0.0.0.0',
      '次に使うサーバー (ネットワークブートでファイルを読み込む TFTP サーバーなど)。普通の DHCP では 0 のことが多い。'
    ),
    addr(
      'giaddr',
      'Relay IP (giaddr)',
      '0.0.0.0',
      'リレーを通ったとき、リレーが自分のアドレスを入れる。サーバーはこれを見て、どのネットワーク向けのアドレスを貸すか決める。'
    ),
    {
      key: 'chaddr',
      name: 'Client MAC (chaddr)',
      bits: 48,
      value: macToBigInt(HOST.clientMac),
      show: HOST.clientMac,
      desc: 'クライアントの MAC。サーバーはこれで端末を見分け、同じ端末には同じ IP を貸すことが多い。IP を持たない相手への返事もこの MAC 宛てに送る。',
    },
    zeros(
      'chpad',
      'chaddr の残り',
      10,
      'chaddr 欄は 16 byte あり、MAC 6 byte の後ろは 0 で埋める (もっと長いアドレスを使うリンク層のための余白)。'
    ),
    zeros(
      'sname',
      'Server Name (sname)',
      64,
      'サーバーのホスト名を入れられる欄。ふつうは空のまま 64 byte 送る。'
    ),
    zeros(
      'file',
      'Boot File (file)',
      128,
      'ネットワークブートで読み込むファイル名。PC やスマホのアドレス取得では空。'
    ),
    ...options,
    ...(padBytes > 0
      ? [
          zeros(
            'pad',
            'Padding',
            padBytes,
            `BOOTP 時代の最小長 ${BOOTP_MIN_BYTES} byte に揃えるための 0 埋め。古い中継機器が短いメッセージを捨てないようにする。`
          ),
        ]
      : []),
  ]
}

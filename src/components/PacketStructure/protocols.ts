import type { IpVersion, LayerId, Protocol } from './types'

/** 1 通ぶん。from はどちらが送るか (peers の 0 番目 = client) */
export type StepMeta = { label: string; from: 'client' | 'server' }

/** プロトコル選択の表に並べる、各層に何が入るか */
export type StackCells = {
  app?: string
  l4?: string
  icmp?: string
  ip: string
}

export type ProtocolGroup = 'udp' | 'tcp' | 'ip' | 'eth'

export type ProtocolMeta = {
  label: string
  group: ProtocolGroup
  /** [送り始める側, 応える側] の呼び名 */
  peers: [string, string]
  steps: StepMeta[]
  ipVersions: IpVersion[]
  /** 片方の IP しか選べない理由 */
  ipNote?: string
  /** 同じリンクの中だけで完結する (ルーターを越えない) */
  isOnLink?: boolean
  cells: StackCells
  summary: string
  /** 最初に選んでおくフィールド */
  focus: string
}

const CS: [string, string] = ['クライアント', 'サーバー']
const LINK: [string, string] = ['自分', 'ゲートウェイ']
const pair = (request: string, response: string): StepMeta[] => [
  { label: request, from: 'client' },
  { label: response, from: 'server' },
]

export const PROTOCOLS: Record<Protocol, ProtocolMeta> = {
  ntp: {
    label: 'NTP',
    group: 'udp',
    peers: CS,
    steps: pair('リクエスト', 'レスポンス'),
    ipVersions: [4, 6],
    cells: { app: 'NTP', l4: 'UDP', ip: 'IP' },
    summary:
      '時刻合わせ。UDP 123 番に固定 48 byte のメッセージを 1 往復させる。',
    focus: 'ntp.xmt',
  },
  dns: {
    label: 'DNS',
    group: 'udp',
    peers: CS,
    steps: pair('問い合わせ', '応答'),
    ipVersions: [4, 6],
    cells: { app: 'DNS', l4: 'UDP', ip: 'IP' },
    summary:
      '名前から IP アドレスを引く。UDP 53 番。名前が可変長なので、欄が 32bit 境界に揃わない。',
    focus: 'dns.qname',
  },
  dhcp: {
    label: 'DHCP',
    group: 'udp',
    peers: CS,
    steps: [
      { label: 'Discover', from: 'client' },
      { label: 'Offer', from: 'server' },
      { label: 'Request', from: 'client' },
      { label: 'ACK', from: 'server' },
    ],
    ipVersions: [4],
    ipNote: 'DHCP は IPv4 だけ (IPv6 は DHCPv6 / RA という別の仕組み)',
    isOnLink: true,
    cells: { app: 'DHCP', l4: 'UDP', ip: 'IP' },
    summary:
      'IP アドレスを借りる 4 通。まだアドレスを持たない端末は 0.0.0.0 から全体宛てに送る。',
    focus: 'dhcp.yiaddr',
  },
  vxlan: {
    label: 'VXLAN',
    group: 'udp',
    peers: ['VTEP A', 'VTEP B'],
    steps: pair('行き (Echo Request)', '帰り (Echo Reply)'),
    ipVersions: [4, 6],
    cells: { app: 'VXLAN', l4: 'UDP', ip: 'IP' },
    summary:
      '離れた場所の機器同士を同じ L2 につないで見せるトンネル。UDP の中に Ethernet フレームが丸ごと入り、層が 2 周する。',
    focus: 'vxlan.vni',
  },
  tcp: {
    label: 'TCP',
    group: 'tcp',
    peers: CS,
    steps: [
      { label: 'SYN', from: 'client' },
      { label: 'SYN-ACK', from: 'server' },
      { label: 'ACK', from: 'client' },
    ],
    ipVersions: [4, 6],
    cells: { l4: 'TCP', ip: 'IP' },
    summary:
      'TCP の接続を始める 3 通 (3-way handshake)。データは空で、最初の 2 通はヘッダのオプションで互いの能力を伝え合う。',
    focus: 'tcp.flag.syn',
  },
  http: {
    label: 'HTTP',
    group: 'tcp',
    peers: CS,
    steps: pair('GET', '200 OK'),
    ipVersions: [4, 6],
    cells: { app: 'HTTP', l4: 'TCP', ip: 'IP' },
    summary:
      '接続が確立した後、TCP にデータが載る。HTTP/1.1 は中身が ASCII の行なので、バイト列の右側でそのまま読める。',
    focus: 'http.start',
  },
  tls: {
    label: 'TLS',
    group: 'tcp',
    peers: CS,
    steps: pair('ClientHello', 'ServerHello'),
    ipVersions: [4, 6],
    cells: { app: 'TLS', l4: 'TCP', ip: 'IP' },
    summary:
      'HTTPS の最初の挨拶。暗号化が始まる前なので、行き先の名前 (SNI) や使える暗号の一覧が平文で流れる。',
    focus: 'tls.ext_sni',
  },
  icmp: {
    label: 'ping',
    group: 'ip',
    peers: CS,
    steps: pair('Echo Request', 'Echo Reply'),
    ipVersions: [4, 6],
    cells: { icmp: 'ICMP', ip: 'IP' },
    summary:
      'ping。ポートを持たず IP の上に直接載り、送ったデータをそのまま返してもらう。',
    focus: 'icmp.type',
  },
  trace: {
    label: 'traceroute',
    group: 'ip',
    peers: ['クライアント', 'ルーター'],
    steps: pair('TTL=1 の Echo', 'Time Exceeded'),
    ipVersions: [4, 6],
    cells: { icmp: 'ICMP', ip: 'IP' },
    summary:
      'TTL を 1, 2, 3… と増やして送り、途中のルーターが返す「TTL 切れ」で経路を 1 段ずつ調べる。返事の中に元のパケットの先頭が入っている。',
    focus: 'ip.ttl',
  },
  ndp: {
    label: 'NDP',
    group: 'ip',
    peers: LINK,
    steps: pair('近隣要請 (NS)', '近隣広告 (NA)'),
    ipVersions: [6],
    ipNote: 'NDP は IPv6 だけ (IPv4 では ARP)',
    isOnLink: true,
    cells: { icmp: 'ICMPv6', ip: 'IPv6' },
    summary:
      'IPv6 版の ARP。全員宛てのブロードキャストを使わず、相手のアドレスから決まるマルチキャストに問い合わせる。',
    focus: 'icmp.target',
  },
  arp: {
    label: 'ARP',
    group: 'eth',
    peers: LINK,
    steps: pair('要求', '応答'),
    ipVersions: [4],
    ipNote: 'ARP は IPv4 だけ (IPv6 では NDP)',
    isOnLink: true,
    cells: { ip: 'ARP' },
    summary:
      'IPv4 アドレスから同じリンク上の MAC アドレスを引く。IP を使わず Ethernet に直接載る。',
    focus: 'arp.oper',
  },
}

export const PROTOCOL_ORDER: Protocol[] = [
  'ntp',
  'dns',
  'dhcp',
  'vxlan',
  'tcp',
  'http',
  'tls',
  'icmp',
  'trace',
  'ndp',
  'arp',
]

export const GROUPS: { id: ProtocolGroup; label: string }[] = [
  { id: 'udp', label: 'UDP の上' },
  { id: 'tcp', label: 'TCP の上' },
  { id: 'ip', label: 'IP の上' },
  { id: 'eth', label: 'Ethernet の上' },
]

/** 表示する IP バージョン。選べないプロトコルでは選べる方に寄せる (選んだ値は覚えておく) */
export const effectiveIp = (p: Protocol, wanted: IpVersion): IpVersion =>
  PROTOCOLS[p].ipVersions.includes(wanted) ? wanted : PROTOCOLS[p].ipVersions[0]

export const LAYER_LEAD: Record<LayerId, string> = {
  ntp: '固定 48 byte。時刻そのものは後半の 4 つの 64bit タイムスタンプに入り、前半はサーバーの素性と信用度を表す。',
  dns: '12 byte の固定ヘッダの後に、質問と (応答なら) 回答のレコードが続く。数はヘッダの COUNT 欄で分かる。',
  dhcp: '昔の BOOTP の形をそのまま使う。前半 236 byte は固定の欄 (使わない欄も 0 で埋めて送る)、後半はマジッククッキーに続く「番号・長さ・値」のオプションの列。',
  http: 'HTTP/1.1 は 1 行ずつ CR LF (0x0D 0x0A) で区切ったテキスト。空行でヘッダが終わり、その後が本文。',
  tls: '5 byte のレコードヘッダの中に、ハンドシェイクのメッセージが入る 2 段構え。拡張 (extension) は「種類 2 byte・長さ 2 byte・中身」の列。',
  vxlan:
    '8 byte だけ。どの仮想ネットワーク (VNI) のフレームかを示し、すぐ後ろに内側の Ethernet フレームが続く。',
  udp: '8 byte だけ。ポート番号で「どのプログラム宛てか」を分け、長さとチェックサムを持つ。再送も順序保証も無いので、1 往復で済む NTP や DNS に向く。',
  tcp: '基本 20 byte + オプション (最大 40 byte)。通し番号と確認応答で、抜けた所の再送と順序の保証をする。',
  icmp: 'IP の Protocol 番号で直接運ばれる制御メッセージ。ポートは無く、Type と Code で種類を表す。',
  ip: '宛先までの経路をまたいで届けるための住所。送信元と宛先は端から端まで変わらない。',
  arp: '固定 28 byte。「この IP の MAC は誰？」と全員に聞き、持ち主だけが答える。',
  eth: '同じリンク上の隣の機器まで運ぶための封筒。',
  'in-eth':
    'VXLAN が運ぶ内側のフレーム。仮想マシン同士が同じスイッチにつながっているつもりで送ったものが、そのまま入っている (FCS は付かない)。',
  'in-ip':
    '仮想ネットワーク側の IP。外側の IP (VTEP 同士の住所) とは別の番地を使う。',
  'in-icmp':
    '内側で交わされている ping。外側の経路からは中身として運ばれるだけ。',
  'q-ip':
    'TTL が尽きて捨てられた元のパケットの IP ヘッダ。ルーターに届いた時点の値がそのまま引用される (TTL は 1 のまま、長さの欄も元の全体の長さ)。',
  'q-icmp':
    '捨てられたパケットの中身。IPv4 は RFC 792 の最低限 (先頭 8 byte) だけ、IPv6 は丸ごと返る。送った側は Identifier と Sequence で、どの探りへの返事かを突き合わせる。',
  pad: '',
}

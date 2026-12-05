import type { LayerId, Protocol } from './types'

export const ON_PATH_ROWS = [
  [
    '宛先 / 送信元 MAC',
    'ルーターを越えるたびに付け替わる。L2 はリンク 1 本ぶんの配送しか受け持たない',
  ],
  ['FCS', 'フレームの中身が変わるので、送り出す機器が毎回計算し直す'],
  [
    'TTL / Hop Limit',
    'ルーターごとに 1 減る。0 になったら捨てて ICMP で知らせる (traceroute はこれを利用する)',
  ],
  [
    'IPv4 Header Checksum',
    'TTL が変わるので毎ホップ再計算。IPv6 はこの手間を省くためにヘッダチェックサムを持たない',
  ],
  [
    '送信元 IP / ポート',
    'NAT を通ると書き換わり、IPv4 と TCP / UDP のチェックサムも合わせて直される',
  ],
  [
    'アプリのデータ (NTP / DNS など)',
    '経路上では変わらない。改ざんへの備えは上の層の仕事 (NTS、DNSSEC、TLS)',
  ],
]

type Ref = [name: string, label: string, href: string]
const rfc = (no: number, label: string): Ref => [
  `RFC ${no}`,
  label,
  `https://www.rfc-editor.org/rfc/rfc${no}`,
]

export const REFS: Record<Protocol | 'common', Ref[]> = {
  ntp: [rfc(5905, 'NTPv4'), rfc(8915, 'NTS')],
  dns: [rfc(1035, 'DNS')],
  dhcp: [rfc(2131, 'DHCP'), rfc(2132, 'DHCP オプション')],
  vxlan: [rfc(7348, 'VXLAN')],
  tcp: [rfc(9293, 'TCP'), rfc(7323, 'Window Scale / Timestamps')],
  http: [rfc(9112, 'HTTP/1.1'), rfc(9110, 'HTTP の意味論')],
  tls: [rfc(8446, 'TLS 1.3'), rfc(6066, 'SNI'), rfc(7301, 'ALPN')],
  icmp: [rfc(792, 'ICMP'), rfc(4443, 'ICMPv6')],
  trace: [rfc(792, 'ICMP'), rfc(4443, 'ICMPv6'), rfc(1812, 'ルーターの要件')],
  ndp: [rfc(4861, 'NDP'), rfc(4291, 'IPv6 アドレス')],
  arp: [rfc(826, 'ARP')],
  common: [
    rfc(768, 'UDP'),
    rfc(791, 'IPv4'),
    rfc(8200, 'IPv6'),
    rfc(1071, 'チェックサムの計算'),
  ],
}

/** 層の表の下に添える補足。'protocol:layer' があればそちらを優先する */
const LAYER_NOTE: Partial<Record<LayerId | `${Protocol}:${LayerId}`, string>> =
  {
    ntp: '48 byte の後ろに拡張フィールド (NTS の認証情報など) や、旧来の対称鍵認証 (Key ID 4 byte + MAC) が続くことがある。リクエストでは Transmit 以外ほぼ 0 で、応答で初めて全部が埋まる。',
    tcp: 'SYN → SYN-ACK → ACK の 3 通で接続が確立する。MSS や Window Scale のような能力の申告は最初の 2 通にだけ載り、確立後のセグメントは Timestamps だけを付ける。',
    ip: 'IPv6 はヘッダが 40 byte に増える (アドレスが 4 倍) 一方、チェックサムと断片化の欄を捨てて固定長にしている。',
    arp: '応答を受けたクライアントは IP と MAC の対応を ARP テーブル (ip neigh で見える) に覚え、しばらくは問い合わせずに使う。',
    dhcp: '貸出期間が半分過ぎると、クライアントは同じサーバーへ直接 Request を送って延長する (このときは送信元も自分のアドレスになる)。サーバーが別のネットワークにいるときは、ルーターの DHCP リレーが Hops と giaddr を書いて中継する。',
    http: 'HTTPS ではこの行がそのまま TLS の暗号の中に入るので、経路上からは読めない。HTTP/2 以降はテキストではなく、バイナリのフレームに置き換わる。',
    tls: 'TLS 1.3 では ServerHello より後のメッセージ (証明書や Finished) はすべて暗号化され、レコードの種類も 23 (アプリのデータ) に見せかける。経路上から読めるのは ClientHello と ServerHello まで。',
    vxlan:
      '内側のフレームには FCS を付けない (外側の FCS が全体を守る)。外側に 50 byte (IPv6 なら 70 byte) 足されるので、内側の MTU を 1450 に下げて使うのが普通。',
    'ndp:icmp':
      'NA を受け取ったクライアントは IPv6 アドレスと MAC の対応を近隣キャッシュ (ip -6 neigh で見える) に覚える。ルーター自身の存在は、別の ICMPv6 (Router Advertisement) で前もって知らされている。',
    'trace:icmp':
      'traceroute は TTL を 1 ずつ増やして同じ探りを送り、返事をくれたルーターのアドレスを順に並べる。宛先まで届くと Time Exceeded ではなく Echo Reply が返ってきて終わる。',
  }

export const layerNote = (protocol: Protocol, layer: LayerId) =>
  LAYER_NOTE[`${protocol}:${layer}`] ?? LAYER_NOTE[layer]

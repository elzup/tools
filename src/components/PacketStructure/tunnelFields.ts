import { macToBigInt } from './bytes'
import { hex } from './netFields'
import type { FieldSpec, IpVersion } from './types'

/** ICMP Time Exceeded のヘッダ 8 byte。後ろに元のパケットの引用が続く */
export const timeExceededFields = (
  ipv: IpVersion,
  checksum: number
): FieldSpec[] => {
  const type = ipv === 4 ? 11 : 3
  return [
    {
      key: 'type',
      name: 'Type',
      bits: 8,
      value: BigInt(type),
      show: `${type} Time Exceeded`,
      desc:
        ipv === 4
          ? '11 = Time Exceeded (時間切れ)。ルーターが TTL を 1 減らして 0 になったパケットを捨て、送り主に知らせる。'
          : 'ICMPv6 の 3 = Time Exceeded。Hop Limit が 0 になったパケットを捨てたルーターが送り主に知らせる。',
    },
    {
      key: 'code',
      name: 'Code',
      bits: 8,
      value: 0n,
      show: '0 転送中に TTL 切れ',
      desc: '0 = 転送中に TTL (Hop Limit) が尽きた。1 = 断片の組み立てが時間内に終わらなかった。',
    },
    {
      key: 'csum',
      name: 'Checksum',
      bits: 16,
      value: BigInt(checksum),
      show: hex(checksum, 4),
      desc:
        ipv === 4
          ? 'ICMP メッセージ全体 (後ろの引用部分を含む) の 1 の補数和。'
          : '擬似ヘッダ + 後ろの引用部分を含む ICMPv6 メッセージ全体の 1 の補数和。',
    },
    {
      key: 'unused',
      name: 'Unused',
      bits: 32,
      value: 0n,
      show: '0',
      desc: '使わない 4 byte。0 で送る。',
    },
  ]
}

/** VXLAN の外側の送信元ポート。内側のヘッダのハッシュから 49152〜65535 の範囲で選ぶ (RFC 7348) */
export const VXLAN_SRC_PORT = { request: 54_877, response: 61_302 } as const
export const VXLAN_PORT = 4789
// 24bit の仮想ネットワーク番号。運用者が決める値
const VNI = 5001

/** 内側の 2 台 (仮想マシン)。オーバーレイ側は私設アドレス (RFC 1918) を使う */
export const OVERLAY = {
  macA: '02:00:5e:20:00:01',
  macB: '02:00:5e:20:00:02',
  ipA: '10.0.0.1',
  ipB: '10.0.0.2',
} as const

export const vxlanFields = (): FieldSpec[] => [
  {
    key: 'flags',
    name: 'Flags',
    bits: 8,
    value: 0x08n,
    show: '0x08 (I = 1)',
    desc: '0x08 の I フラグだけが立つ。VNI 欄が有効という印。',
  },
  {
    key: 'rsv1',
    name: 'Reserved',
    bits: 24,
    value: 0n,
    show: '0',
    desc: '予約。0 で送る。',
  },
  {
    key: 'vni',
    name: 'VNI',
    bits: 24,
    value: BigInt(VNI),
    show: `${VNI}`,
    desc: '仮想ネットワークの番号 (24bit で約 1600 万個)。VLAN の 12bit (4094 個) では足りないデータセンター向けに広げたもの。受け取った VTEP はこの番号の仮想スイッチへ内側のフレームを流す。',
  },
  {
    key: 'rsv2',
    name: 'Reserved',
    bits: 8,
    value: 0n,
    show: '0',
    desc: '予約。0 で送る。',
  },
]

export const innerEthFields = (src: string, dst: string): FieldSpec[] => [
  {
    key: 'dst',
    name: 'Destination MAC',
    bits: 48,
    value: macToBigInt(dst),
    show: dst,
    desc: '内側の宛先 = 相手の仮想マシンの MAC。2 台は同じスイッチにつながっているつもりなので、ゲートウェイを挟まず直接相手の MAC を書く。',
  },
  {
    key: 'src',
    name: 'Source MAC',
    bits: 48,
    value: macToBigInt(src),
    show: src,
    desc: '送った仮想マシンの MAC。VTEP はこれを覚えて、返事をどの VTEP へ送ればよいかを学ぶ。',
  },
  {
    key: 'type',
    name: 'EtherType',
    bits: 16,
    value: 0x0800n,
    show: '0x0800 IPv4',
    desc: '中身のプロトコル。外側と同じく 0x0800 = IPv4。',
  },
]

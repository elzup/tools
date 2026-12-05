import type { BitField } from './bytes'

export type Protocol =
  | 'ntp'
  | 'dns'
  | 'dhcp'
  | 'vxlan'
  | 'tcp'
  | 'http'
  | 'tls'
  | 'icmp'
  | 'trace'
  | 'ndp'
  | 'arp'
export type LayerId =
  | 'eth'
  | 'arp'
  | 'ip'
  | 'icmp'
  | 'udp'
  | 'tcp'
  | 'ntp'
  | 'dns'
  | 'dhcp'
  | 'http'
  | 'tls'
  | 'vxlan'
  /** VXLAN が運ぶ内側のフレーム */
  | 'in-eth'
  | 'in-ip'
  | 'in-icmp'
  /** ICMP エラーが引用して返す、元のパケットの先頭 */
  | 'q-ip'
  | 'q-icmp'
  | 'pad'
/** 2 者のどちらが送るか。request = クライアント側から、response = サーバー側から */
export type Direction = 'request' | 'response'
export type IpVersion = 4 | 6

/** 1 フィールドの定義と、サンプルで入る値 */
export type FieldSpec = BitField & {
  key: string
  name: string
  /** ビット図の細い欄 (1〜2 bit) に載せる略号。無ければ name */
  abbr?: string
  /** ビット図に載せる短い解釈 */
  show: string
  desc: string
}

/** フレーム内の位置が決まったフィールド */
export type Field = FieldSpec & {
  id: string
  layer: LayerId
  /** Ethernet フレーム先頭 (宛先 MAC の 1 bit 目) からの bit 位置 */
  bitOffset: number
}

export type Layer = {
  id: LayerId
  title: string
  /** 見出しに付ける層の番号 (L2 / L3 / L4 / L7 など) */
  osi: string
  fields: Field[]
  byteOffset: number
  byteLength: number
}

export type Frame = {
  protocol: Protocol
  /** 何通目か (0 始まり) */
  step: number
  ipVersion: IpVersion
  /** 宛先 MAC から FCS まで (プリアンブルと IFG は含まない) */
  bytes: Uint8Array
  /** フレーム先頭から順。Ethernet ヘッダが先頭、詰め物 (pad) があれば末尾 */
  layers: Layer[]
  fcs: Field
  fields: Field[]
}

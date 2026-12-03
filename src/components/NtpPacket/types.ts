import type { BitField } from './bytes'

export type LayerId = 'eth' | 'ip' | 'udp' | 'ntp'
export type Direction = 'request' | 'response'
export type IpVersion = 4 | 6

/** 1 フィールドの定義と、サンプルで入る値 */
export type FieldSpec = BitField & {
  key: string
  name: string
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
  fields: Field[]
  byteOffset: number
  byteLength: number
}

export type Frame = {
  direction: Direction
  ipVersion: IpVersion
  /** 宛先 MAC から FCS まで (プリアンブルと IFG は含まない) */
  bytes: Uint8Array
  layers: Layer[]
  fcs: Field
  fields: Field[]
}

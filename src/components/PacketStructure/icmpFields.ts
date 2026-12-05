import { bytesToBigInt } from './bytes'
import { hex } from './netFields'
import type { Direction, FieldSpec, IpVersion } from './types'

const ECHO_ID = 0x1a2b
const ECHO_SEQ = 1
// Linux の ping は既定で 56 byte のデータを付ける (先頭 16 byte が送信時刻、残りが 0x10 から増える模様)
const PATTERN_BYTES = 40
const PATTERN_START = 0x10

const ECHO_TYPE = {
  4: { request: 8, reply: 0 },
  6: { request: 128, reply: 129 },
} as const

// 送信時刻 (秒 + マイクロ秒、64bit リトルエンディアン) を模した固定値
const stamp = Uint8Array.from([
  0x10, 0x5b, 0x5e, 0x6a, 0, 0, 0, 0, 0x40, 0xe8, 0x03, 0, 0, 0, 0, 0,
])
const STAMP_BYTES = stamp.length
const pattern = Uint8Array.from(
  { length: PATTERN_BYTES },
  (_, i) => PATTERN_START + i
)

export const ICMP_DATA_BYTES = STAMP_BYTES + PATTERN_BYTES

export const icmpFields = (
  dir: Direction,
  ipv: IpVersion,
  checksum: number
): FieldSpec[] => {
  const isReq = dir === 'request'
  const type = ECHO_TYPE[ipv][isReq ? 'request' : 'reply']
  const name = isReq ? 'Echo Request' : 'Echo Reply'
  return [
    {
      key: 'type',
      name: 'Type',
      bits: 8,
      value: BigInt(type),
      show: `${type} ${name}`,
      desc:
        ipv === 4
          ? '種類。8 = Echo Request (ping)、0 = Echo Reply、3 = 宛先到達不能、11 = TTL 切れ (traceroute が使う)。'
          : 'ICMPv6 の種類。128 = Echo Request、129 = Echo Reply。IPv6 では ARP の代わりの近隣探索 (135 / 136) も ICMPv6 で行う。',
    },
    {
      key: 'code',
      name: 'Code',
      bits: 8,
      value: 0n,
      show: '0',
      desc: 'Type ごとの詳細。宛先到達不能なら「ネットワーク / ホスト / ポート」のどれに届かないかが入る。Echo では 0。',
    },
    {
      key: 'csum',
      name: 'Checksum',
      bits: 16,
      value: BigInt(checksum),
      show: hex(checksum, 4),
      desc:
        ipv === 4
          ? 'ICMP メッセージ全体の 1 の補数和。IPv4 の ICMP は擬似ヘッダを含めない。'
          : 'ICMPv6 は UDP と同じく擬似ヘッダ (送信元・宛先 IP、長さ、Next Header 58) を含めて計算する。',
    },
    {
      key: 'id',
      name: 'Identifier',
      bits: 16,
      value: BigInt(ECHO_ID),
      show: hex(ECHO_ID, 4),
      desc: 'どの ping プロセスの要求かを区別する番号。応答には同じ値が返る (ポート番号の代わり)。',
    },
    {
      key: 'seq',
      name: 'Sequence Number',
      bits: 16,
      value: BigInt(ECHO_SEQ),
      show: `${ECHO_SEQ}`,
      desc: '1 回送るごとに 1 増える。ping の出力の icmp_seq がこれ。抜けた番号があればパケットロス。',
    },
    {
      key: 'stamp',
      name: 'Data: 送信時刻',
      bits: STAMP_BYTES * 8,
      value: bytesToBigInt(stamp),
      show: `${STAMP_BYTES} byte`,
      desc: 'ping がデータの先頭に入れる送信時刻。応答にそのまま返ってくるので、受け取った時刻との差で往復時間を出す (相手の時計は使わない)。',
    },
    {
      key: 'pattern',
      name: 'Data: 埋め草',
      bits: PATTERN_BYTES * 8,
      value: bytesToBigInt(pattern),
      show: `${hex(PATTERN_START, 2)}〜 ${PATTERN_BYTES} byte`,
      desc: 'サイズを揃えるための並び。ping -s で長さを変えられる。応答は中身をそのまま返す。',
    },
  ]
}

import { bytesToBigInt, ipv6ToBigInt, macToBigInt, toHex } from './bytes'
import { HOST } from './hosts'
import { hex } from './netFields'
import type { Direction, FieldSpec } from './types'

const low32 = (ipv6: string) => ipv6ToBigInt(ipv6) & 0xffff_ffffn

/** 要請ノードマルチキャスト ff02::1:ffXX:XXXX (下位 24bit を相手のアドレスから取る) */
export const solicitedNode = (ipv6: string) => {
  const low24 = Number(ipv6ToBigInt(ipv6) & 0xff_ffffn)
  const hi = (0xff00 | (low24 >> 16)).toString(16)
  return `ff02::1:${hi}:${(low24 & 0xffff).toString(16)}`
}

/** IPv6 マルチキャストの宛先 MAC 33:33:XX:XX:XX:XX (下位 32bit を写す) */
export const multicastMac = (ipv6: string) =>
  `33:33:${toHex(low32(ipv6), 8).match(/../g)?.join(':')}`

const linkLayerOption = (type: 1 | 2, mac: string): FieldSpec => ({
  key: 'opt',
  name:
    type === 1
      ? 'Option: Source Link-Layer Address'
      : 'Option: Target Link-Layer Address',
  bits: 64,
  value: (bytesToBigInt(Uint8Array.from([type, 1])) << 48n) | macToBigInt(mac),
  show: `type ${type} / len 1 / ${mac}`,
  desc:
    type === 1
      ? '自分の MAC を添えておく。受け取った側はこれを覚えるので、返事のためにもう一度問い合わせなくて済む。長さは 8 byte 単位で 1。'
      : '答え。問い合わせられたアドレスを持つ機器の MAC。ARP 応答の Sender MAC にあたる。長さは 8 byte 単位で 1。',
})

export const ndpFields = (dir: Direction, checksum: number): FieldSpec[] => {
  const isSolicit = dir === 'request'
  const type = isSolicit ? 135 : 136
  const head: FieldSpec[] = [
    {
      key: 'type',
      name: 'Type',
      bits: 8,
      value: BigInt(type),
      show: `${type} ${isSolicit ? 'Neighbor Solicitation' : 'Neighbor Advertisement'}`,
      desc: 'ICMPv6 の種類。135 = 近隣要請 (この IP の MAC は誰？)、136 = 近隣広告 (それは私)。ルーター探索の 133 / 134 も同じ仲間。',
    },
    {
      key: 'code',
      name: 'Code',
      bits: 8,
      value: 0n,
      show: '0',
      desc: 'NDP では常に 0。',
    },
    {
      key: 'csum',
      name: 'Checksum',
      bits: 16,
      value: BigInt(checksum),
      show: hex(checksum, 4),
      desc: '擬似ヘッダ (送信元・宛先 IP、長さ、Next Header 58) + ICMPv6 メッセージ全体の 1 の補数和。',
    },
  ]
  const flags: FieldSpec[] = isSolicit
    ? [
        {
          key: 'rsv',
          name: 'Reserved',
          bits: 32,
          value: 0n,
          show: '0',
          desc: '予約。0 で送る。',
        },
      ]
    : [
        {
          key: 'r',
          name: 'Router Flag',
          abbr: 'R',
          bits: 1,
          value: 1n,
          show: '1',
          desc: '答えた機器がルーターなら 1。',
        },
        {
          key: 's',
          name: 'Solicited Flag',
          abbr: 'S',
          bits: 1,
          value: 1n,
          show: '1',
          desc: '問い合わせへの返事なら 1。頼まれずに知らせる (MAC が変わったときなど) なら 0。',
        },
        {
          key: 'o',
          name: 'Override Flag',
          abbr: 'O',
          bits: 1,
          value: 1n,
          show: '1',
          desc: '1 なら、相手が覚えている古い MAC をこの値で上書きしてよい。',
        },
        {
          key: 'rsv',
          name: 'Reserved',
          bits: 29,
          value: 0n,
          show: '0',
          desc: '予約。0 で送る。',
        },
      ]
  return [
    ...head,
    ...flags,
    {
      key: 'target',
      name: 'Target Address',
      bits: 128,
      value: ipv6ToBigInt(HOST.gatewayLinkLocal),
      show: HOST.gatewayLinkLocal,
      desc: isSolicit
        ? 'MAC を知りたい相手の IPv6 アドレス。ここではデフォルトゲートウェイ (ルーターのリンクローカルアドレス)。ARP 要求の Target IP にあたる。'
        : '問い合わせられたアドレス。自分のものなので答えている。',
    },
    linkLayerOption(
      isSolicit ? 1 : 2,
      isSolicit ? HOST.clientMac : HOST.gatewayMac
    ),
  ]
}

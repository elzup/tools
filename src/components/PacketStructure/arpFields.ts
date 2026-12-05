import { ipv4ToBigInt, macToBigInt } from './bytes'
import { HOST } from './hosts'
import { ETHER_TYPE, type MacPair } from './netFields'
import type { Direction, FieldSpec } from './types'

const UNKNOWN_MAC = '00:00:00:00:00:00'

/** ARP 要求は全員宛て、応答は要求してきた本人宛て */
export const arpMacs = (dir: Direction): MacPair =>
  dir === 'request'
    ? { src: HOST.clientMac, dst: HOST.broadcastMac }
    : { src: HOST.gatewayMac, dst: HOST.clientMac }

export const arpFields = (dir: Direction): FieldSpec[] => {
  const isReq = dir === 'request'
  const sender = isReq
    ? { mac: HOST.clientMac, ip: HOST.clientV4 }
    : { mac: HOST.gatewayMac, ip: HOST.gatewayV4 }
  const target = isReq
    ? { mac: UNKNOWN_MAC, ip: HOST.gatewayV4 }
    : { mac: HOST.clientMac, ip: HOST.clientV4 }
  return [
    {
      key: 'htype',
      name: 'Hardware Type',
      bits: 16,
      value: 1n,
      show: '1 Ethernet',
      desc: 'リンク層の種類。1 = Ethernet。',
    },
    {
      key: 'ptype',
      name: 'Protocol Type',
      bits: 16,
      value: BigInt(ETHER_TYPE.ipv4),
      show: '0x0800 IPv4',
      desc: '引きたいアドレスの種類。EtherType と同じ番号で、0x0800 = IPv4。',
    },
    {
      key: 'hlen',
      name: 'HW Address Length',
      abbr: 'HLEN',
      bits: 8,
      value: 6n,
      show: '6',
      desc: 'MAC アドレスの長さ (byte)。',
    },
    {
      key: 'plen',
      name: 'Protocol Address Length',
      abbr: 'PLEN',
      bits: 8,
      value: 4n,
      show: '4',
      desc: 'IP アドレスの長さ (byte)。',
    },
    {
      key: 'oper',
      name: 'Operation',
      bits: 16,
      value: isReq ? 1n : 2n,
      show: isReq ? '1 request' : '2 reply',
      desc: '1 = 要求 (この IP の MAC は誰？)、2 = 応答 (それは私の MAC)。',
    },
    {
      key: 'sha',
      name: 'Sender MAC',
      bits: 48,
      value: macToBigInt(sender.mac),
      show: sender.mac,
      desc: '送り手の MAC。受け取った側はこれを ARP テーブルに覚えるので、要求を聞いただけの相手も送り手の MAC を知る。',
    },
    {
      key: 'spa',
      name: 'Sender IP',
      bits: 32,
      value: ipv4ToBigInt(sender.ip),
      show: sender.ip,
      desc: '送り手の IP。',
    },
    {
      key: 'tha',
      name: 'Target MAC',
      bits: 48,
      value: macToBigInt(target.mac),
      show: target.mac,
      desc: isReq
        ? 'まだ分からないので 0 で埋める。これを知るための要求。'
        : '要求してきた相手の MAC。',
    },
    {
      key: 'tpa',
      name: 'Target IP',
      bits: 32,
      value: ipv4ToBigInt(target.ip),
      show: target.ip,
      desc: isReq
        ? '探している IP。ここではデフォルトゲートウェイ。外のサーバーへ送る前に、まずルーターの MAC を引く。'
        : '要求してきた相手の IP。',
    },
  ]
}

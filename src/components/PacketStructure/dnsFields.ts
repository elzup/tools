import { asciiBytes, bytesToBigInt, ipv4ToBigInt } from './bytes'
import { hex } from './netFields'
import type { Direction, FieldSpec } from './types'

const QUERY_ID = 0x5c3a
const QNAME = 'example.com'
const ANSWER_IP = '198.51.100.80'
const ANSWER_TTL = 300
const TYPE_A = 1
const CLASS_IN = 1
// 応答の名前は「DNS メッセージ先頭から 12 byte 目 (= 質問の QNAME)」を指す圧縮ポインタ
const NAME_POINTER = 0xc000 | 12

/** "example.com" → 07 'example' 03 'com' 00 (ラベルごとに長さを前置) */
export const encodeName = (name: string): Uint8Array =>
  Uint8Array.from([
    ...name.split('.').flatMap((label) => [label.length, ...asciiBytes(label)]),
    0,
  ])

const bit = (
  key: string,
  name: string,
  on: boolean,
  desc: string
): FieldSpec => ({
  key,
  name,
  bits: 1,
  value: on ? 1n : 0n,
  show: on ? '1' : '0',
  desc,
})

const count = (
  key: string,
  name: string,
  n: number,
  desc: string
): FieldSpec => ({
  key,
  name,
  bits: 16,
  value: BigInt(n),
  show: `${n}`,
  desc,
})

export const dnsFields = (dir: Direction): FieldSpec[] => {
  const isRes = dir === 'response'
  const qname = encodeName(QNAME)
  const question: FieldSpec[] = [
    {
      key: 'qname',
      name: 'QNAME',
      bits: qname.length * 8,
      value: bytesToBigInt(qname),
      show: QNAME,
      desc: `問い合わせる名前。ドットで区切らず、ラベルごとに長さ 1 byte を前に付け、最後を 0 で終える (07 example 03 com 00 の ${qname.length} byte)。可変長なので、後ろの欄は 32bit 境界に揃わない。`,
    },
    {
      key: 'qtype',
      name: 'QTYPE',
      bits: 16,
      value: BigInt(TYPE_A),
      show: '1 A',
      desc: '欲しいレコードの種類。1 = A (IPv4)、28 = AAAA (IPv6)、5 = CNAME、15 = MX、16 = TXT。',
    },
    {
      key: 'qclass',
      name: 'QCLASS',
      bits: 16,
      value: BigInt(CLASS_IN),
      show: '1 IN',
      desc: 'クラス。ほぼ常に 1 = IN (インターネット)。',
    },
  ]
  const answer: FieldSpec[] = [
    {
      key: 'aname',
      name: 'NAME',
      bits: 16,
      value: BigInt(NAME_POINTER),
      show: `${hex(NAME_POINTER, 4)} → +12`,
      desc: '回答の名前。同じ名前を繰り返さず、上位 2bit を 11 にした「メッセージ先頭から何 byte 目か」のポインタで質問の QNAME を指す (名前の圧縮)。',
    },
    {
      key: 'atype',
      name: 'TYPE',
      bits: 16,
      value: BigInt(TYPE_A),
      show: '1 A',
      desc: 'レコードの種類。',
    },
    {
      key: 'aclass',
      name: 'CLASS',
      bits: 16,
      value: BigInt(CLASS_IN),
      show: '1 IN',
      desc: 'クラス。',
    },
    {
      key: 'ttl',
      name: 'TTL',
      bits: 32,
      value: BigInt(ANSWER_TTL),
      show: `${ANSWER_TTL} 秒`,
      desc: 'この答えをキャッシュしてよい秒数。IP の TTL (ホップ数) とは別物。',
    },
    {
      key: 'rdlen',
      name: 'RDLENGTH',
      bits: 16,
      value: 4n,
      show: '4',
      desc: '続く RDATA のバイト数。A レコードなら IPv4 アドレスの 4。',
    },
    {
      key: 'rdata',
      name: 'RDATA',
      bits: 32,
      value: ipv4ToBigInt(ANSWER_IP),
      show: ANSWER_IP,
      desc: '答えの本体。A レコードなので IPv4 アドレス。',
    },
  ]
  return [
    {
      key: 'id',
      name: 'ID',
      bits: 16,
      value: BigInt(QUERY_ID),
      show: hex(QUERY_ID, 4),
      desc: '問い合わせごとの乱数。応答にも同じ値が入り、どの質問への答えかを対応付ける。送信元ポートの乱数化と合わせて、偽の応答を混ぜ込む攻撃 (キャッシュポイズニング) を難しくする。',
    },
    bit('qr', 'QR', isRes, '0 = 問い合わせ、1 = 応答。'),
    {
      key: 'opcode',
      name: 'Opcode',
      bits: 4,
      value: 0n,
      show: '0 QUERY',
      desc: '問い合わせの種類。0 = 通常の問い合わせ。',
    },
    bit(
      'aa',
      'AA',
      false,
      'Authoritative Answer。権威サーバー自身の答えなら 1。キャッシュサーバー (リゾルバ) 経由なら 0。'
    ),
    bit(
      'tc',
      'TC',
      false,
      'Truncated。UDP に入りきらず切り詰めた。受け手は TCP で問い合わせ直す。'
    ),
    bit(
      'rd',
      'RD',
      true,
      'Recursion Desired。「最後まで調べて答えて」という依頼。クライアントは普通 1。'
    ),
    bit(
      'ra',
      'RA',
      isRes,
      'Recursion Available。このサーバーが再帰問い合わせを受け付ける。'
    ),
    bit('z', 'Z', false, '予約。0。'),
    bit(
      'ad',
      'AD',
      false,
      'Authentic Data。DNSSEC の検証に成功した答えなら 1。'
    ),
    bit('cd', 'CD', false, 'Checking Disabled。DNSSEC の検証をしなくてよい。'),
    {
      key: 'rcode',
      name: 'RCODE',
      bits: 4,
      value: 0n,
      show: '0 NOERROR',
      desc: '結果。0 = 成功、3 = NXDOMAIN (その名前は無い)、2 = SERVFAIL。',
    },
    count('qd', 'QDCOUNT', 1, '質問の数。実際には常に 1。'),
    count('an', 'ANCOUNT', isRes ? 1 : 0, '回答レコードの数。'),
    count('ns', 'NSCOUNT', 0, '権威サーバーの情報 (NS) の数。'),
    count(
      'ar',
      'ARCOUNT',
      0,
      '追加レコードの数。最近のリゾルバは EDNS の OPT レコードを 1 つ載せ、512 byte を超える UDP 応答を受けられると伝えることが多い。'
    ),
    ...question,
    ...(isRes ? answer : []),
  ]
}

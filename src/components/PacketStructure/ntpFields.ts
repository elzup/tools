import {
  type Instant,
  encodeNtpShort,
  encodeNtpTimestamp,
  formatInstant,
  instantAt,
  ipv4ToBigInt,
  toUnsigned,
} from './bytes'
import { BASE_UNIX, type Times } from './timing'
import type { Direction, FieldSpec } from './types'

/** 応答側サーバー (stratum 2) が同期している上位サーバー。TEST-NET-2 の文書用アドレス */
export const UPSTREAM_IPV4 = '198.51.100.7'

const ROOT_DELAY_SEC = 0.0102
const ROOT_DISPERSION_SEC = 0.0205
const POLL_LOG2 = 6
const CLIENT_PRECISION = -20
const SERVER_PRECISION = -24

const at = (offsetSec: number): Instant => instantAt(BASE_UNIX, offsetSec)

const tsShow = (label: string, offsetSec: number) =>
  `${label} ${formatInstant(at(offsetSec)).slice(11, 26)}`

const log2Show = (n: number) => {
  const sec = 2 ** n
  const human = sec >= 1 ? `${sec} 秒` : `${(sec * 1e9).toPrecision(3)} ns`
  return `${n} (2^${n} = ${human})`
}

const shortShow = (sec: number) =>
  `${(Math.round(sec * 65536) / 65536).toFixed(6)} 秒`

export const ntpFields = (dir: Direction, t: Times): FieldSpec[] => {
  const isReq = dir === 'request'
  const zeroTs = (key: string, name: string, desc: string): FieldSpec => ({
    key,
    name,
    bits: 64,
    value: 0n,
    show: '0 (未使用)',
    desc,
  })
  const ts = (
    key: string,
    name: string,
    label: string,
    offsetSec: number,
    desc: string
  ): FieldSpec => ({
    key,
    name,
    bits: 64,
    value: encodeNtpTimestamp(at(offsetSec)),
    show: tsShow(label, offsetSec),
    desc,
  })

  const refDesc =
    'サーバーの時計を最後に合わせた (上位と同期した) 時刻。古すぎるとクライアントはこのサーバーを信用しない。'
  const orgDesc =
    'Origin。リクエストの Transmit Timestamp (T1) をサーバーがそのまま書き戻す。クライアントは手元の T1 と一致するかを見て、自分宛ての応答か・偽造や重複でないかを判定する。'
  const recDesc =
    'Receive。サーバーがリクエストを受け取った時刻 (T2、サーバー時計)。'
  const xmtDesc = isReq
    ? 'Transmit。クライアントが送信した時刻 (T1、クライアント時計)。実装によっては乱数を入れ、本当の T1 は手元にだけ覚えておく (時刻を外に漏らさず、応答の照合にも使える)。'
    : 'Transmit。サーバーが応答を送り出した時刻 (T3、サーバー時計)。'

  return [
    {
      key: 'li',
      name: 'LI',
      bits: 2,
      value: 0n,
      show: '0',
      desc: 'Leap Indicator。0 = 警告なし、1 = 今日の最後の 1 分が 61 秒 (うるう秒挿入)、2 = 59 秒 (削除)、3 = 未同期。',
    },
    {
      key: 'vn',
      name: 'VN',
      bits: 3,
      value: 4n,
      show: '4',
      desc: 'Version Number。NTPv4 なら 4。v3 のクライアントとも互換がある。',
    },
    {
      key: 'mode',
      name: 'Mode',
      bits: 3,
      value: isReq ? 3n : 4n,
      show: isReq ? '3 client' : '4 server',
      desc: '3 = client、4 = server、1 / 2 = symmetric (ピア同士)、5 = broadcast、6 = 制御 (ntpq)、7 = 実装独自 (ntpdc。monlist が増幅攻撃に悪用された)。',
    },
    {
      key: 'stratum',
      name: 'Stratum',
      bits: 8,
      value: isReq ? 0n : 2n,
      show: isReq ? '0 未指定' : '2 二次',
      desc: '基準時計からの段数。1 = GPS や原子時計に直結した一次サーバー、2〜15 = その下流、16 = 未同期。0 は Kiss-o\'-Death (Reference ID に "RATE" "DENY" などの理由が入る)。',
    },
    {
      key: 'poll',
      name: 'Poll',
      bits: 8,
      value: toUnsigned(POLL_LOG2, 8),
      show: log2Show(POLL_LOG2),
      desc: '問い合わせ間隔の上限を 2 の指数 (秒) で表す符号付き 8bit。6 なら 64 秒。安定するにつれ 10 (1024 秒) 程度まで伸びる。',
    },
    {
      key: 'precision',
      name: 'Precision',
      bits: 8,
      value: toUnsigned(isReq ? CLIENT_PRECISION : SERVER_PRECISION, 8),
      show: log2Show(isReq ? CLIENT_PRECISION : SERVER_PRECISION),
      desc: '送り手が時計を読むときの分解能を 2 の指数 (秒) で表す符号付き 8bit。2 の補数なので -24 は 0xE8。',
    },
    {
      key: 'rootDelay',
      name: 'Root Delay',
      bits: 32,
      value: isReq ? 0n : encodeNtpShort(ROOT_DELAY_SEC),
      show: isReq ? '0' : shortShow(ROOT_DELAY_SEC),
      desc: '一次サーバー (stratum 1) までの往復遅延の合計。NTP short 形式 (上位 16bit 秒 + 下位 16bit 端数)。',
    },
    {
      key: 'rootDisp',
      name: 'Root Dispersion',
      bits: 32,
      value: isReq ? 0n : encodeNtpShort(ROOT_DISPERSION_SEC),
      show: isReq ? '0' : shortShow(ROOT_DISPERSION_SEC),
      desc: '一次サーバーまでに積み上がった誤差の見積もり。short 形式。クライアントはこれと Root Delay から「このサーバーの時刻はどれくらい信用できるか」を出す。',
    },
    {
      key: 'refid',
      name: 'Reference ID',
      bits: 32,
      value: isReq ? 0n : ipv4ToBigInt(UPSTREAM_IPV4),
      show: isReq ? '0' : `${UPSTREAM_IPV4} (上位)`,
      desc: 'stratum 1 なら基準源の 4 文字 ASCII ("GPS" "PPS" など)。stratum 2 以上なら同期先サーバーの IPv4 アドレス (IPv6 なら MD5 ハッシュの先頭 4 byte)。ループ検出に使う。',
    },
    isReq
      ? zeroTs('ref', 'Reference Timestamp', refDesc)
      : ts('ref', 'Reference Timestamp', 'ref', t.ref, refDesc),
    isReq
      ? zeroTs('org', 'Origin Timestamp', orgDesc)
      : ts('org', 'Origin Timestamp', 'T1', t.t1, orgDesc),
    isReq
      ? zeroTs('rec', 'Receive Timestamp', recDesc)
      : ts('rec', 'Receive Timestamp', 'T2', t.t2, recDesc),
    ts(
      'xmt',
      'Transmit Timestamp',
      isReq ? 'T1' : 'T3',
      isReq ? t.t1 : t.t3,
      xmtDesc
    ),
  ]
}

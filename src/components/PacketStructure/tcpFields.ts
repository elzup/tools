import { bytesToBigInt } from './bytes'
import type { Endpoints } from './hosts'
import { hex } from './netFields'
import type { FieldSpec, IpVersion } from './types'

// ISN と TSval は乱数で決まる値。サンプルとして固定する
const CLIENT_ISN = 0x1f3c9a47
const SERVER_ISN = 0x9b2e41d0
const CLIENT_TSVAL = 0xa1b2c3d4
const SERVER_TSVAL = 0x5e1b2c3d
// TSval は 1 ms 刻みの時計。1 往復ぶん (数十 ms) 進んだ値にする
const RTT_TICKS = 25
// Linux が SYN / SYN-ACK に載せる初期ウィンドウの典型値
const CLIENT_WINDOW = 64_240
const SERVER_WINDOW = 65_160
const WINDOW_SCALE = 7
// 確立後は 2^7 で割った値を載せる (Linux の典型値。64256 / 65152 byte を表す)
const CLIENT_SCALED_WINDOW = 502
const SERVER_SCALED_WINDOW = 509
// MTU 1500 − IP ヘッダ − TCP 基本ヘッダ 20
const mss = (ipv: IpVersion) => 1500 - (ipv === 4 ? 20 : 40) - 20

const u16 = (v: number) => [(v >> 8) & 0xff, v & 0xff]
const u32 = (v: number) => [...u16(v >>> 16), ...u16(v & 0xffff)]
const opt = (b: number[]) => bytesToBigInt(Uint8Array.from(b))

type Flag = { key: string; desc: string }

const FLAGS: Flag[] = [
  {
    key: 'CWR',
    desc: 'Congestion Window Reduced。ECN の通知を受けて送信量を減らしたことを伝える。',
  },
  {
    key: 'ECE',
    desc: 'ECN-Echo。経路の混雑通知 (IP の ECN) を受け取ったことを相手に返す。SYN では ECN を使えるかの交渉にも使う。',
  },
  { key: 'URG', desc: 'Urgent Pointer 欄が有効。実際にはほぼ使われない。' },
  {
    key: 'ACK',
    desc: 'Acknowledgment Number 欄が有効。接続が確立した後は常に立つ。',
  },
  {
    key: 'PSH',
    desc: '受け取ったらバッファに溜めずにすぐアプリへ渡してほしい。データを載せたセグメントに付く。',
  },
  {
    key: 'RST',
    desc: '接続を強制的に打ち切る。閉じたポートへの SYN にはこれが返る。',
  },
  { key: 'SYN', desc: '接続の開始。互いの通し番号の初期値を同期する。' },
  { key: 'FIN', desc: 'こちらから送るデータはもう無い (片側ずつ閉じる)。' },
]

/** 1 セグメントぶんの値と、その読み方 */
export type TcpSegment = {
  seq: number
  seqShow: string
  seqDesc: string
  /** null なら ACK フラグが立っておらず、欄は 0 で送る */
  ack: { value: number; show: string } | null
  flags: string[]
  window: number
  windowShow: string
  windowDesc: string
  options: FieldSpec[]
}

const tsOption = (key: string, tsval: number, tsecr: number): FieldSpec => ({
  key,
  name: 'Option: Timestamps',
  bits: 80,
  value: opt([8, 10, ...u32(tsval), ...u32(tsecr)]),
  show: `TSval ${hex(tsval, 8)} TSecr ${hex(tsecr, 8)}`,
  desc: 'kind 8 / len 10。TSval は自分の時計、TSecr は相手の TSval の折り返し。往復時間の測定と、通し番号が一周したときの取り違え防止 (PAWS) に使う。',
})

const nopOption = (key: string): FieldSpec => ({
  key,
  name: 'Option: NOP',
  bits: 8,
  value: opt([1]),
  show: 'NOP',
  desc: 'kind 1。次のオプションを 4 byte 境界に揃えるための詰め物。',
})

/** SYN と SYN-ACK にだけ載る能力の申告。並びは Linux が送る順 */
const synOptions = (ipv: IpVersion, tsval: number, tsecr: number) => [
  {
    key: 'mss',
    name: 'Option: MSS',
    bits: 32,
    value: opt([2, 4, ...u16(mss(ipv))]),
    show: `MSS ${mss(ipv)}`,
    desc: `kind 2 / len 4。1 セグメントで受け取れるデータの最大長。MTU 1500 − IP ヘッダ − TCP 20 = ${mss(ipv)}。SYN にだけ載せる。`,
  },
  {
    key: 'sackok',
    name: 'Option: SACK Permitted',
    bits: 16,
    value: opt([4, 2]),
    show: 'SACK OK',
    desc: 'kind 4 / len 2。抜けた部分だけ再送を頼める SACK を使えると伝える。',
  },
  tsOption('ts', tsval, tsecr),
  nopOption('nop'),
  {
    key: 'ws',
    name: 'Option: Window Scale',
    bits: 24,
    value: opt([3, 3, WINDOW_SCALE]),
    show: `×2^${WINDOW_SCALE}`,
    desc: `kind 3 / len 3。以後の Window 欄を 2^${WINDOW_SCALE} 倍して読む。16bit の上限 65535 byte を超えて受け取れるようにする。両方が SYN に載せたときだけ有効。`,
  },
]

/** 確立後は Timestamps だけを、NOP 2 つで 4 byte 境界に揃えて載せる */
const establishedOptions = (tsval: number, tsecr: number) => [
  nopOption('nop'),
  nopOption('nop2'),
  tsOption('ts', tsval, tsecr),
]

const SYN_WINDOW_DESC =
  'あと何 byte 受け取れるか。SYN と SYN-ACK ではウィンドウスケールがまだ効かないので、そのままの値で読む。'

const scaled = (window: number) => ({
  window,
  windowShow: `${window} (×${2 ** WINDOW_SCALE} = ${window * 2 ** WINDOW_SCALE})`,
  windowDesc: `あと何 byte 受け取れるか。SYN で Window Scale ${WINDOW_SCALE} を交換済みなので、${window} × 2^${WINDOW_SCALE} = ${window * 2 ** WINDOW_SCALE} byte と読む。`,
})

const ESTABLISHED_SEQ_DESC =
  '送るデータの先頭バイトの通し番号。SYN が番号を 1 つ消費したので、自分の ISN + 1 から数える。'

/** 3-way handshake の step 通目 (0 = SYN, 1 = SYN-ACK, 2 = ACK) */
export const handshakeSegment = (step: number, ipv: IpVersion): TcpSegment => {
  if (step === 0) {
    return {
      seq: CLIENT_ISN,
      seqShow: `${hex(CLIENT_ISN, 8)} (ISN)`,
      seqDesc:
        '送るデータの先頭バイトの通し番号。SYN では初期値 (ISN) を乱数で選ぶ。SYN 自体も番号を 1 つ消費する。',
      ack: null,
      flags: ['SYN'],
      window: CLIENT_WINDOW,
      windowShow: `${CLIENT_WINDOW}`,
      windowDesc: SYN_WINDOW_DESC,
      options: synOptions(ipv, CLIENT_TSVAL, 0),
    }
  }
  if (step === 1) {
    return {
      seq: SERVER_ISN,
      seqShow: `${hex(SERVER_ISN, 8)} (ISN)`,
      seqDesc:
        'サーバー側の通し番号の初期値 (ISN)。クライアントとは別に、こちらも乱数で選ぶ。',
      ack: {
        value: CLIENT_ISN + 1,
        show: `${hex(CLIENT_ISN + 1, 8)} = 相手の ISN + 1`,
      },
      flags: ['SYN', 'ACK'],
      window: SERVER_WINDOW,
      windowShow: `${SERVER_WINDOW}`,
      windowDesc: SYN_WINDOW_DESC,
      options: synOptions(ipv, SERVER_TSVAL, CLIENT_TSVAL),
    }
  }
  return {
    seq: CLIENT_ISN + 1,
    seqShow: `${hex(CLIENT_ISN + 1, 8)} = ISN + 1`,
    seqDesc: ESTABLISHED_SEQ_DESC,
    ack: {
      value: SERVER_ISN + 1,
      show: `${hex(SERVER_ISN + 1, 8)} = 相手の ISN + 1`,
    },
    flags: ['ACK'],
    ...scaled(CLIENT_SCALED_WINDOW),
    options: establishedOptions(CLIENT_TSVAL + RTT_TICKS, SERVER_TSVAL),
  }
}

/**
 * 確立後にデータを載せたセグメント。クライアントが先に requestLength byte 送り、
 * サーバーはそれを受け取った前提で返す
 */
export const dataSegment = (
  isFromClient: boolean,
  requestLength: number
): TcpSegment =>
  isFromClient
    ? {
        seq: CLIENT_ISN + 1,
        seqShow: `${hex(CLIENT_ISN + 1, 8)} = ISN + 1`,
        seqDesc: ESTABLISHED_SEQ_DESC,
        ack: {
          value: SERVER_ISN + 1,
          show: `${hex(SERVER_ISN + 1, 8)} = 相手の ISN + 1`,
        },
        flags: ['ACK', 'PSH'],
        ...scaled(CLIENT_SCALED_WINDOW),
        options: establishedOptions(CLIENT_TSVAL + RTT_TICKS, SERVER_TSVAL),
      }
    : {
        seq: SERVER_ISN + 1,
        seqShow: `${hex(SERVER_ISN + 1, 8)} = ISN + 1`,
        seqDesc: ESTABLISHED_SEQ_DESC,
        ack: {
          value: CLIENT_ISN + 1 + requestLength,
          show: `${hex(CLIENT_ISN + 1 + requestLength, 8)} = 相手の ISN + 1 + ${requestLength}`,
        },
        flags: ['ACK', 'PSH'],
        ...scaled(SERVER_SCALED_WINDOW),
        options: establishedOptions(
          SERVER_TSVAL + RTT_TICKS,
          CLIENT_TSVAL + RTT_TICKS
        ),
      }

const optionBytes = (options: FieldSpec[]) =>
  options.reduce((s, o) => s + o.bits / 8, 0)

export const tcpFields = (
  ep: Endpoints,
  seg: TcpSegment,
  checksum: number
): FieldSpec[] => {
  const on = new Set(seg.flags)
  const optLen = optionBytes(seg.options)
  const words = (20 + optLen) / 4
  return [
    {
      key: 'sport',
      name: 'Source Port',
      bits: 16,
      value: BigInt(ep.srcPort),
      show: `${ep.srcPort}`,
      desc: `送り出す側のポート。クライアントは空いている一時ポートを使い、サーバーからの返事には待ち受けポート (${ep.serverPort}) が入る。`,
    },
    {
      key: 'dport',
      name: 'Destination Port',
      bits: 16,
      value: BigInt(ep.dstPort),
      show: `${ep.dstPort}`,
      desc: `宛先のポート。サーバーは ${ep.serverPort} 番 (${ep.service}) で待ち受けている。送信元・宛先の IP とポートの 4 つ組で接続を区別する。`,
    },
    {
      key: 'seq',
      name: 'Sequence Number',
      bits: 32,
      value: BigInt(seg.seq >>> 0),
      show: seg.seqShow,
      desc: seg.seqDesc,
    },
    {
      key: 'ack',
      name: 'Acknowledgment Number',
      bits: 32,
      value: BigInt((seg.ack?.value ?? 0) >>> 0),
      show: seg.ack?.show ?? '0 (未使用)',
      desc: '次に受け取りたいバイトの番号 (ここまで受け取った、という返事)。ACK フラグが立っているときだけ意味がある。',
    },
    {
      key: 'doff',
      name: 'Data Offset',
      abbr: 'Off',
      bits: 4,
      value: BigInt(words),
      show: `${words} (${words * 4} byte)`,
      desc: `ヘッダ長を 32bit 語の数で表す。基本 20 byte + オプション ${optLen} byte = ${words} 語。データはこの後ろから始まる。`,
    },
    {
      key: 'rsv',
      name: 'Reserved',
      abbr: 'Rsv',
      bits: 4,
      value: 0n,
      show: '0',
      desc: '予約。0 で送る。',
    },
    ...FLAGS.map((f) => ({
      // Acknowledgment Number / Urgent Pointer の key (ack / urg) と衝突しないよう分ける
      key: `flag.${f.key.toLowerCase()}`,
      name: f.key,
      bits: 1,
      value: on.has(f.key) ? 1n : 0n,
      show: on.has(f.key) ? '1' : '0',
      desc: f.desc,
    })),
    {
      key: 'win',
      name: 'Window',
      bits: 16,
      value: BigInt(seg.window),
      show: seg.windowShow,
      desc: seg.windowDesc,
    },
    {
      key: 'csum',
      name: 'Checksum',
      bits: 16,
      value: BigInt(checksum),
      show: hex(checksum, 4),
      desc: '擬似ヘッダ (送信元・宛先 IP、プロトコル番号 6、TCP 長) + TCP ヘッダ + データの 1 の補数和。省略できない。',
    },
    {
      key: 'urg',
      name: 'Urgent Pointer',
      bits: 16,
      value: 0n,
      show: '0',
      desc: 'URG が立っているときだけ使う。',
    },
    ...seg.options,
  ]
}

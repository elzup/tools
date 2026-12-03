/** サンプルの時計設定。θ はサーバー時計 − クライアント時計 */
export type Clock = { thetaMs: number; outMs: number; backMs: number }

export const DEFAULT_CLOCK: Clock = { thetaMs: 25, outMs: 12, backMs: 14 }

/** サンプルの基準時刻。ページを決定的にするため現在時刻は使わない */
export const BASE_UNIX = Date.UTC(2026, 11, 2, 3, 0, 0) / 1000

// 端数が 0 だと fraction 欄が 00000000 になり、形式の説明にならない
const T1_OFFSET_SEC = 0.256
// サーバー内で受信から送信までにかかる時間。実機の典型値 (数十 µs) に合わせた
const SERVER_PROC_SEC = 0.00005
// サーバーが上位サーバーと最後に時刻を合わせてからの経過。poll 64 秒の途中にあたる値
const REF_AGO_SEC = 37.5

/** BASE_UNIX からの秒数。T1 / T4 はクライアント時計、T2 / T3 / ref はサーバー時計で読んだ値 */
export type Times = {
  t1: number
  t2: number
  t3: number
  t4: number
  ref: number
}

export const computeTimes = (c: Clock): Times => {
  const theta = c.thetaMs / 1000
  const t1 = T1_OFFSET_SEC
  const t2 = t1 + theta + c.outMs / 1000
  const t3 = t2 + SERVER_PROC_SEC
  const t4 = t3 - theta + c.backMs / 1000
  return { t1, t2, t3, t4, ref: t2 - REF_AGO_SEC }
}

/** RFC 5905 の offset θ = ((T2 − T1) + (T3 − T4)) / 2 */
export const ntpOffset = (t: Times): number => (t.t2 - t.t1 + (t.t3 - t.t4)) / 2

/** RFC 5905 の往復遅延 δ = (T4 − T1) − (T3 − T2) */
export const ntpDelay = (t: Times): number => t.t4 - t.t1 - (t.t3 - t.t2)

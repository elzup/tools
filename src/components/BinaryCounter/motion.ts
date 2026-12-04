import { easeInOut } from './mechanism'

/** 右端の板の動き。base 回ぶん押し終え、いま base+1 回目を phase (0..1) まで押している */
export type Motion = {
  readonly base: number
  readonly phase: number
  readonly target: number
  readonly isAuto: boolean
  /** 1 秒あたりのカウント数 */
  readonly speed: number
}

/**
 * 1 回の押下のうち、板が裏返るのに使う割合。
 * 残りの時間で、1 → 0 になった板のレバーが重力で垂れる (押し終えてから垂れるので後に回す)
 */
export const FLIP_SHARE = 0.75

export const initialMotion = (speed: number): Motion => ({
  base: 0,
  phase: 0,
  target: 0,
  isAuto: false,
  speed,
})

const goal = (motion: Motion) =>
  motion.isAuto ? Number.POSITIVE_INFINITY : motion.target

export const isMoving = (motion: Motion) => motion.base < goal(motion)

/** dt 秒進める。押し終えた回数が増えたかどうかも返す */
export const stepMotion = (
  motion: Motion,
  dt: number
): { motion: Motion; hasSettled: boolean } => {
  if (!isMoving(motion)) return { motion, hasSettled: false }
  const phase = motion.phase + dt * motion.speed
  if (phase < 1) return { motion: { ...motion, phase }, hasSettled: false }
  const base = motion.base + 1
  // 連続運転中は余りを次の回に持ち越し、速くしても動きが途切れないようにする
  const carry = base < goal(motion) ? Math.min(phase - 1, 0.99) : 0
  return { motion: { ...motion, base, phase: carry }, hasSettled: true }
}

/** +1 を予約する。押している途中なら、その回の後ろに積む */
export const pushOnce = (motion: Motion): Motion => ({
  ...motion,
  target: Math.max(motion.target, motion.base) + 1,
})

export const setAuto = (motion: Motion, isAuto: boolean): Motion => ({
  ...motion,
  isAuto,
  // 止めたときは押しかけの 1 回だけ最後まで回す
  target: isAuto ? motion.target : motion.base + (motion.phase > 0 ? 1 : 0),
})

export const jumpTo = (motion: Motion, count: number): Motion => ({
  ...motion,
  base: count,
  phase: 0,
  target: count,
  isAuto: false,
})

/** 右端の板が何カウントぶん回ったか (途中は小数) */
export const countOf = (motion: Motion) =>
  motion.base + easeInOut(Math.min(motion.phase / FLIP_SHARE, 1))

/** 裏返し終えた後、レバーが垂れていく進み具合。裏返し中と停止中は null */
export const dropProgressOf = (motion: Motion) =>
  motion.phase > FLIP_SHARE
    ? (motion.phase - FLIP_SHARE) / (1 - FLIP_SHARE)
    : null

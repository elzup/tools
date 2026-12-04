import { QUARTER_TURN, easeInOut } from './mechanism'

/** ハンドルの動き。base 回ぶん押し終え、いま base+1 回目を phase (0..1) まで押している */
export type Motion = {
  readonly base: number
  readonly phase: number
  readonly target: number
  readonly isAuto: boolean
  /** 1 秒あたりのカウント数 */
  readonly speed: number
}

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
  // 連続運転中は余りを次の回に持ち越し、速くしても回転が途切れないようにする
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

export const crankAngleOf = (motion: Motion) =>
  (motion.base + easeInOut(motion.phase)) * QUARTER_TURN

// 木製バイナリカウンターの機構モデル。
//
// 角度は度。ψ は軸 (+x) まわりの位置角で、+y (上) から +z (手前) へ測る。
// ブロックを θ 回すと、ブロックに固定された点の ψ は θ だけ増える
// (上の面が手前へ倒れてくる向き)。
//
// 各ブロックは 4 面に 0 / 1 / 0 / 1 を持ち、1 カウントで 90° 回る。
// 左隣 (上位桁) への桁上がりは次の 3 部品で伝える:
//   1. ブロック左面の欠け歯車 (CARRY_SECTORS の 90° 区間 2 か所だけに歯がある)
//   2. 枠に固定した軸 (ψ = MESH_PSI の方向) で空転する伝達ピニオン
//   3. 隣のブロック右面の全周歯車
// 同軸で回る剛体どうしの接触は相対角にしか依存しないため、
// 「1→0 のときだけ送る」には枠に固定された部品 (2) が要る。

export const QUARTER_TURN = 90
export const FULL_TURN = 360

/** 伝達ピニオンの方向。真後ろに置くと正面からは見えない */
export const MESH_PSI = 270

export type Sector = { readonly from: number; readonly to: number }

/**
 * 欠け歯車の歯がある区間 (ブロック固定座標の ψ)。
 * θ ∈ [90, 180] と [270, 360] (どちらも面が 1 → 0 に変わる回転) の間だけ
 * ピニオンの前を通るように MESH_PSI から逆算してある。
 */
export const CARRY_SECTORS: readonly Sector[] = [
  { from: 90, to: 180 },
  { from: 270, to: 360 },
]

export const BLOCK_GEAR_TEETH = 12
export const PINION_TEETH = 8
export const BLOCK_PITCH_RADIUS = 0.45
export const PINION_PITCH_RADIUS =
  (BLOCK_PITCH_RADIUS * PINION_TEETH) / BLOCK_GEAR_TEETH
/** ブロック軸とピニオン軸の距離。ブロックの角 (半対角 0.707) が回っても当たらない */
export const PINION_DISTANCE = BLOCK_PITCH_RADIUS + PINION_PITCH_RADIUS

/** ブロックが 1° 回ったときのピニオンの回転角 (向きは逆) */
export const PINION_RATIO = -BLOCK_GEAR_TEETH / PINION_TEETH

const DIGIT_FACES = [0, 1, 0, 1] as const

export const mod = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor

const overlap = (a0: number, a1: number, b0: number, b1: number) =>
  Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

/**
 * ブロックが 0 から θ (累積, θ ≥ 0) まで回る間に、
 * 1 つの区間の歯がピニオンの前を通った角度の合計。
 */
const sectorArcPassed = (theta: number, sector: Sector) => {
  // ψ_local + t ≡ MESH_PSI となる t が区間の歯がピニオン前にいる回転量
  const length = sector.to - sector.from
  const start = mod(MESH_PSI - sector.to, FULL_TURN)
  const turns = Math.floor(theta / FULL_TURN)
  const rest = theta - turns * FULL_TURN
  const partial =
    overlap(0, rest, start, start + length) +
    overlap(0, rest, start - FULL_TURN, start + length - FULL_TURN)
  return turns * length + partial
}

/**
 * ブロック i が累積 θ 回ったときにピニオン経由で送られる角度 = ブロック i+1 の回転角。
 * 歯車比はピニオンで打ち消し合うので 1 : 1。
 */
export const carriedAngle = (theta: number) =>
  CARRY_SECTORS.reduce(
    (sum, sector) => sum + sectorArcPassed(Math.max(0, theta), sector),
    0
  )

/** ブロック i がいまピニオンを回している (桁上がり中) か */
export const isMeshing = (theta: number) => {
  const local = mod(MESH_PSI - theta, FULL_TURN)
  return CARRY_SECTORS.some(
    (sector) => local > sector.from && local < sector.to
  )
}

/** ハンドル (最下位ブロック) の累積角から全ブロックの累積角を求める。添字 0 が最下位桁 */
export const blockAngles = (crankAngle: number, bits: number) =>
  Array.from({ length: bits - 1 }).reduce<number[]>(
    (angles) => [...angles, carriedAngle(angles[angles.length - 1])],
    [crankAngle]
  )

/** ブロック i+1 と噛み合うピニオンの回転角 */
export const pinionAngle = (nextBlockAngle: number) =>
  nextBlockAngle * PINION_RATIO

/** 正面に向いている面の数字 */
export const frontDigit = (theta: number) =>
  DIGIT_FACES[mod(Math.round(theta / QUARTER_TURN), DIGIT_FACES.length)]

/** 正面の数字を並べた値 */
export const displayedValue = (angles: readonly number[]) =>
  angles.reduce((sum, theta, index) => sum + frontDigit(theta) * 2 ** index, 0)

/** 1 カウントぶんのハンドルの動き。押し始めと止まり際をなめらかにする */
export const easeInOut = (t: number) => t * t * (3 - 2 * t)

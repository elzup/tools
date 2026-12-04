// 木製バイナリカウンター (表裏の板) の機構モデル。
//
// 角度は度。板は横に通した 1 本の軸 (x) で回り、上端が奥へ倒れる向きにだけ回る。
// θ = 0 で表の 0 が正面、θ = 180 で裏の 1 が正面。1 カウントで右端の板が 180° 裏返る。
//
// 桁上がりの部品は、各板の 1 の面の角にピン 1 本で留めたレバーだけ。
// ピンが重心からずれているので、レバーは重力で向きを変える:
//   - 板が 1 を見せている (レバーが上) と左へ倒れ、左隣の板の手前に張り出す
//   - 板が 0 を見せている (レバーが下) と真下に垂れ、自分の板の幅に収まる
// 1 → 0 で板が回ると、張り出したレバーが左隣の板の上端を奥へ押して一緒に 180° 回す。
// 0 → 1 ではレバーが垂れていて隣に届かない。
// 同じ軸で回る板どうしは相対角しか効かないので、硬い突起だけではこの区別は作れない。
// 板が上か下か (絶対的な向き) を読み分けているのは重力で向きの変わるレバー。

export const HALF_TURN = 180
export const FULL_TURN = 360

/** レバーが左へ倒れきった角度 (0 は板の外へ真っすぐ垂れた向き) */
export const LEVER_FALLEN = 90
/**
 * 0 → 1 の途中でレバーが倒れ始め / 倒れきる板の角度。
 * 90° を過ぎるとレバーが上を向いて倒れ出す。倒れきってから 180° までの間に
 * 左隣の手前へ回り込む (そのとき左隣の板面からは十分離れている)
 */
const LEVER_FALL_FROM = 100
const LEVER_FALL_TO = 160

export const mod = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** 落ちるものは加速するので 2 乗で動かす */
const fall = (t: number) => clamp01(t) ** 2

/** 1 カウントぶんの板の動き。押し始めと止まり際をなめらかにする */
export const easeInOut = (t: number) => t * t * (3 - 2 * t)

/**
 * 板が 0 から累積 θ (≥ 0) まで回る間に、1 → 0 の半回転 (θ mod 360 が 180..360) で
 * 回った角度の合計 = レバーに押されて左隣の板が回る角度。押すだけなので 1 : 1。
 */
export const pushedAngle = (theta: number) => {
  const turns = Math.floor(Math.max(0, theta) / FULL_TURN)
  const rest = Math.max(0, theta) - turns * FULL_TURN
  return turns * HALF_TURN + Math.min(HALF_TURN, Math.max(0, rest - HALF_TURN))
}

/** 右端の板の累積角 = 180° × カウントから全部の板の累積角を求める。添字 0 が最下位桁 (右端) */
export const panelAngles = (count: number, bits: number) =>
  Array.from({ length: bits - 1 }).reduce<number[]>(
    (angles) => [...angles, pushedAngle(angles[angles.length - 1])],
    [count * HALF_TURN]
  )

/** 板がいま 1 → 0 に回っていて、レバーで左隣を押している最中か */
export const isPushing = (theta: number) => {
  const rest = mod(theta, FULL_TURN)
  return rest > HALF_TURN && rest < FULL_TURN
}

/** 正面に向いている面の数字 */
export const frontDigit = (theta: number): 0 | 1 =>
  mod(Math.round(theta / HALF_TURN), 2) === 0 ? 0 : 1

/** 正面の数字を並べた値 */
export const displayedValue = (angles: readonly number[]) =>
  angles.reduce((sum, theta, index) => sum + frontDigit(theta) * 2 ** index, 0)

/** value の下から続く 1 の個数 = value → value+1 で 1 → 0 になる桁の数 */
export const trailingOnes = (value: number) => {
  const step = (rest: number, count: number): number =>
    rest % 2 === 1 ? step(Math.floor(rest / 2), count + 1) : count
  return step(Math.max(0, Math.floor(value)), 0)
}

/**
 * レバーの角度 (0 = 垂れる、90 = 左へ倒れる)。
 * dropProgress: 1 → 0 に回り終えた板で、レバーが垂れていく途中の進み具合 (0..1)。
 * 押している間は左隣に押し付けられているので垂れず、回り終えてから垂れる。
 */
export const leverAngle = (theta: number, dropProgress: number | null) => {
  if (dropProgress !== null) return LEVER_FALLEN * (1 - fall(dropProgress))
  if (mod(theta, FULL_TURN) >= HALF_TURN) return LEVER_FALLEN
  return (
    LEVER_FALLEN *
    fall(
      (mod(theta, FULL_TURN) - LEVER_FALL_FROM) /
        (LEVER_FALL_TO - LEVER_FALL_FROM)
    )
  )
}

/** 全部の板のレバー角。base → base+1 で 1 → 0 になった板だけ dropProgress で垂れていく */
export const leverAngles = (
  angles: readonly number[],
  base: number,
  dropProgress: number | null
) => {
  const dropped = trailingOnes(base)
  return angles.map((theta, index) =>
    leverAngle(theta, index < dropped ? dropProgress : null)
  )
}

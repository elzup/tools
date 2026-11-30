// 地球から打ち出した物体の行き先シミュレーション (依存ゼロ。remotion-algo-video と同じ実装を共有する)
// 単位: 距離 AU / 時間 年 / 質量は GM で扱う (太陽 GM = 4π² AU³/yr²)
// 太陽中心の慣性系。地球と木星は xy 平面上の円軌道を解析的に動かし、物体だけを数値積分する。

export type Vec3 = readonly [number, number, number]

const TWO_PI = Math.PI * 2
const GM_SUN = 4 * Math.PI * Math.PI
const GM_EARTH = GM_SUN * 3.003e-6
const GM_JUPITER = GM_SUN * 9.546e-4
const JUPITER_A = 5.204
const JUPITER_PERIOD = 11.862
// 1 AU/yr を km/s に直す係数
export const KMS_PER_AU_YR = 4.74047
export const EARTH_ESCAPE_KMS = 11.186
const R_SUN = 0.00465
const R_EARTH = 4.2635e-5
// 地球の Hill 半径。ここに再び入ったら「地球に戻ってきた」とみなす
export const EARTH_HILL = 0.01
// 射出直後に Hill 圏内を出る前の判定を避けるため、一度この距離まで離れてから戻りを数える
const RETURN_ARM = 0.02
// 木星軌道の外で太陽に束縛されていなければ戻ってこないので系外とする
const ESCAPE_R = 10
// 刻み幅 = 最寄り天体の「自由落下の時間尺度」× この係数。小さいほど正確で遅い
const STEP_ETA = 0.02
const MAX_DT = 0.004

export type Direction = 'prograde' | 'retrograde' | 'sunward' | 'outward' | 'up'

export const DIRECTIONS: readonly Direction[] = [
  'prograde',
  'retrograde',
  'sunward',
  'outward',
  'up',
]

export const DIRECTION_LABEL: Record<Direction, string> = {
  prograde: '前 (公転方向)',
  retrograde: '後ろ (公転と逆)',
  sunward: '太陽側',
  outward: '外側',
  up: '真上 (公転面に垂直)',
}

// 地球が (1,0,0) にいて +y へ進む瞬間に打ち出す。方向は地球の進行方向基準
const DIRECTION_VEC: Record<Direction, Vec3> = {
  prograde: [0, 1, 0],
  retrograde: [0, -1, 0],
  sunward: [-1, 0, 0],
  outward: [1, 0, 0],
  up: [0, 0, 1],
}

export const directionVec = (direction: Direction): Vec3 =>
  DIRECTION_VEC[direction]

// 地球への衝突は「戻ってきた」物体の一部なので結末には含めず、確率 hitProbability で別に持つ
export type Outcome = 'sun' | 'escape' | 'return' | 'orbit'

export const OUTCOMES: readonly Outcome[] = ['sun', 'escape', 'return', 'orbit']

export const OUTCOME_LABEL: Record<Outcome, string> = {
  sun: '太陽に落ちる',
  escape: '太陽系の外へ',
  return: '地球に戻ってくる',
  orbit: '太陽を回り続ける',
}

export const earthAt = (t: number): Vec3 => [
  Math.cos(TWO_PI * t),
  Math.sin(TWO_PI * t),
  0,
]
export const jupiterAt = (t: number): Vec3 => {
  const angle = (TWO_PI * t) / JUPITER_PERIOD
  return [JUPITER_A * Math.cos(angle), JUPITER_A * Math.sin(angle), 0]
}

// 地表速度 → 地球の重力圏を抜けた後の余剰速度 (km/s)。自転の分は無視する
export const vInfinityKms = (surfaceKms: number): number =>
  Math.sqrt(
    Math.max(0, surfaceKms * surfaceKms - EARTH_ESCAPE_KMS * EARTH_ESCAPE_KMS)
  )

export type LaunchParams = {
  surfaceKms: number
  dir: Vec3
  years: number
  // 軌跡を何年おきに記録するか (0 なら記録しない)
  sampleEvery?: number
  withJupiter?: boolean
}

export type LaunchResult = {
  outcome: Outcome
  endYear: number
  returnYear: number | null
  // Hill 圏に入った回数と、その間に地球へ衝突する確率 (接近ごとの衝突断面積から積算)
  encounters: number
  hitProbability: number
  path: Vec3[]
}

// Hill 圏に入った物体の狙いは Hill 圏の円盤上で一様とみなし、地球の重力で広がった衝突断面積の割合を取る
// p = (R_e / R_hill)^2 * (1 + v_esc^2 / v_inf^2)。v_inf は Hill 圏入口の相対速度から地球の位置エネルギーを引いて出す
export const encounterHitProbability = (relSpeed: number): number => {
  const vInf2 = Math.max(
    1e-6,
    relSpeed * relSpeed - (2 * GM_EARTH) / EARTH_HILL
  )
  const vEsc2 = (2 * GM_EARTH) / R_EARTH
  return Math.min(1, (R_EARTH / EARTH_HILL) ** 2 * (1 + vEsc2 / vInf2))
}

const normalize = (v: Vec3): Vec3 => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

// 1 体からの加速度を (ax, ay, az, 時間尺度) で足し込む。内側ループなので配列を作らずスカラーで扱う
const pull = (
  dx: number,
  dy: number,
  dz: number,
  gm: number,
  acc: number[]
): number => {
  const r2 = dx * dx + dy * dy + dz * dz
  const r = Math.sqrt(r2)
  const k = gm / (r2 * r)
  acc[0] += dx * k
  acc[1] += dy * k
  acc[2] += dz * k
  return Math.sqrt((r2 * r) / gm)
}

export const simulateLaunch = ({
  surfaceKms,
  dir,
  years,
  sampleEvery = 0,
  withJupiter = true,
}: LaunchParams): LaunchResult => {
  const d = normalize(dir)
  const vInf = vInfinityKms(surfaceKms) / KMS_PER_AU_YR
  // Hill 半径の位置から余剰速度で出発させる (地球近傍の双曲線軌道は省略する patched conic 近似)
  let x = 1 + d[0] * EARTH_HILL
  let y = d[1] * EARTH_HILL
  let z = d[2] * EARTH_HILL
  let vx = d[0] * vInf
  let vy = TWO_PI + d[1] * vInf
  let vz = d[2] * vInf
  let t = 0
  let isArmed = false
  let returnYear: number | null = null
  let isInside = true
  let encounters = 0
  let missProbability = 1
  const path: Vec3[] = sampleEvery > 0 ? [[x, y, z]] : []
  let nextSample = sampleEvery
  const acc = [0, 0, 0]

  const accel = (time: number): number => {
    acc[0] = 0
    acc[1] = 0
    acc[2] = 0
    const tauSun = pull(-x, -y, -z, GM_SUN, acc)
    const angle = TWO_PI * time
    const tauEarth = pull(
      Math.cos(angle) - x,
      Math.sin(angle) - y,
      -z,
      GM_EARTH,
      acc
    )
    if (!withJupiter) return Math.min(tauSun, tauEarth)
    const ja = angle / JUPITER_PERIOD
    const tauJ = pull(
      JUPITER_A * Math.cos(ja) - x,
      JUPITER_A * Math.sin(ja) - y,
      -z,
      GM_JUPITER,
      acc
    )
    return Math.min(tauSun, tauEarth, tauJ)
  }

  const finish = (outcome: Outcome): LaunchResult => ({
    outcome,
    endYear: t,
    returnYear,
    encounters,
    hitProbability: 1 - missProbability,
    path,
  })

  let tau = accel(t)
  while (t < years) {
    const dt = Math.min(MAX_DT, STEP_ETA * tau)
    // KDK leapfrog。刻み幅は直前の時間尺度で決めるので厳密な symplectic ではないが、数百年なら十分
    vx += acc[0] * dt * 0.5
    vy += acc[1] * dt * 0.5
    vz += acc[2] * dt * 0.5
    const [px, py, pz] = [x, y, z]
    x += vx * dt
    y += vy * dt
    z += vz * dt
    // path[i] がちょうど i * sampleEvery 年の位置になるように補間する。刻みのずれを残すと、
    // 地球を止めた視点で描いたときに地球の移動分がギザギザになって現れる
    while (sampleEvery > 0 && nextSample <= t + dt) {
      const f = (nextSample - t) / dt
      path.push([px + (x - px) * f, py + (y - py) * f, pz + (z - pz) * f])
      nextSample += sampleEvery
    }
    t += dt
    tau = accel(t)
    vx += acc[0] * dt * 0.5
    vy += acc[1] * dt * 0.5
    vz += acc[2] * dt * 0.5

    const r = Math.sqrt(x * x + y * y + z * z)
    if (r < R_SUN) return finish('sun')
    const angle = TWO_PI * t
    const ex = Math.cos(angle)
    const ey = Math.sin(angle)
    const de = Math.hypot(ex - x, ey - y, z)
    if (de > RETURN_ARM) isArmed = true
    if (de > EARTH_HILL) isInside = false
    if (isArmed && !isInside && de < EARTH_HILL) {
      isInside = true
      encounters += 1
      if (returnYear === null) returnYear = t
      const relSpeed = Math.hypot(vx + TWO_PI * ey, vy - TWO_PI * ex, vz)
      missProbability *= 1 - encounterHitProbability(relSpeed)
    }
    if (r > ESCAPE_R && (vx * vx + vy * vy + vz * vz) / 2 - GM_SUN / r > 0)
      return finish('escape')
  }
  return finish(returnYear === null ? 'orbit' : 'return')
}

// 再現性のために乱数は seed 固定 (mulberry32)
export const seededRandom = (seed: number): (() => number) => {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let r = Math.imul(s ^ (s >>> 15), 1 | s)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export const randomDirection = (rand: () => number): Vec3 => {
  const zc = 2 * rand() - 1
  const phi = TWO_PI * rand()
  const s = Math.sqrt(1 - zc * zc)
  return [s * Math.cos(phi), s * Math.sin(phi), zc]
}

// hitSum は各試行の衝突確率の合計。hitSum / trials が「打ち出した物体が地球に衝突する確率」
export type OutcomeStats = {
  trials: number
  counts: Record<Outcome, number>
  hitSum: number
}

export const emptyStats = (): OutcomeStats => ({
  trials: 0,
  counts: { sun: 0, escape: 0, return: 0, orbit: 0 },
  hitSum: 0,
})

export const addResult = (
  stats: OutcomeStats,
  result: LaunchResult
): OutcomeStats => ({
  trials: stats.trials + 1,
  counts: {
    ...stats.counts,
    [result.outcome]: stats.counts[result.outcome] + 1,
  },
  hitSum: stats.hitSum + result.hitProbability,
})

export const ratioOf = (stats: OutcomeStats, outcome: Outcome): number =>
  stats.trials === 0 ? 0 : stats.counts[outcome] / stats.trials

export const hitRatio = (stats: OutcomeStats): number =>
  stats.trials === 0 ? 0 : stats.hitSum / stats.trials

// 地球と一緒に回る座標系 (地球が常に (1,0,0)) へ変換する。戻ってくる軌道はこちらの方が形が見える
export const toRotating = (p: Vec3, t: number): Vec3 => {
  const c = Math.cos(-TWO_PI * t)
  const s = Math.sin(-TWO_PI * t)
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]
}

// 全方向にランダムに打ち出し、結末ごとの回数を数える
export const monteCarlo = (
  surfaceKms: number,
  trials: number,
  years: number,
  seed = 1
): OutcomeStats => {
  const rand = seededRandom(seed)
  return Array.from({ length: trials }).reduce<OutcomeStats>(
    (stats) =>
      addResult(
        stats,
        simulateLaunch({ surfaceKms, dir: randomDirection(rand), years })
      ),
    emptyStats()
  )
}

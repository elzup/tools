export type Faces = readonly number[]

/** 2 個を 1 回ずつ振ったときの結果の数え上げ (確率は total で割る) */
export type Duel = { win: number; lose: number; tie: number; total: number }

export type Edge = { from: number; to: number; p: number }

export const DIE_NAMES = ['A', 'B', 'C', 'D', 'E', 'F'] as const
export const MAX_DICE = DIE_NAMES.length
const MIN_FACES = 2
// d20 まで書けるようにする (TRPG のサイコロ d4 / d6 / d8 / d10 / d12 / d20 を混ぜて試す)
const MAX_FACES = 20

export const duel = (a: Faces, b: Faces): Duel => {
  const count = (cmp: (x: number, y: number) => boolean) =>
    a.reduce((sum, x) => sum + b.filter((y) => cmp(x, y)).length, 0)
  const win = count((x, y) => x > y)
  const lose = count((x, y) => x < y)
  const total = a.length * b.length
  return { win, lose, tie: total - win - lose, total }
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** 約分した分数の文字列 (24/36 → "2/3") */
export const fraction = (num: number, den: number) => {
  if (num === 0) return '0'
  const g = gcd(num, den)
  return `${num / g}/${den / g}`
}

export const flip = (d: Duel): Duel => ({ ...d, win: d.lose, lose: d.win })

/** 勝ち越す (勝ち > 負け) 組を矢印にする。引き分けの多さは問わない */
export const beats = (d: Duel) => d.win > d.lose

export const duelMatrix = (dice: readonly Faces[]): Duel[][] =>
  dice.map((a) => dice.map((b) => duel(a, b)))

export const distinctCount = (dice: readonly Faces[]) =>
  new Set(dice.flat()).size

/** すくみの矢印 (隣どうしの勝負) に引き分けが出るか。対角の組の引き分けは数えない */
export const cycleHasTie = (matrix: Duel[][], cycle: Edge[]) =>
  cycle.some((e) => matrix[e.from][e.to].tie > 0)

const permutations = (items: readonly number[]): number[][] =>
  items.length <= 1
    ? [[...items]]
    : items.flatMap((head, i) =>
        permutations(items.filter((_, j) => j !== i)).map((rest) => [
          head,
          ...rest,
        ])
      )

/**
 * 全員を 1 周する「すくみ」の順番 (order[i] が order[i+1] に勝ち越し、最後は先頭に戻る)。
 * 候補が複数あるときは最も弱い矢印が最も強いものを返す。
 */
export const findCycle = (matrix: Duel[][]): Edge[] | null => {
  const n = matrix.length
  if (n < 3) return null
  const rest = Array.from({ length: n - 1 }, (_, i) => i + 1)
  const toEdges = (order: number[]) =>
    order.map((from, i) => {
      const to = order[(i + 1) % n]
      const d = matrix[from][to]
      return { from, to, p: d.win / d.total, ok: beats(d) }
    })
  const cycles = permutations(rest)
    .map((perm) => toEdges([0, ...perm]))
    .filter((edges) => edges.every((e) => e.ok))
  if (cycles.length === 0) return null
  const weakest = (edges: Edge[]) => Math.min(...edges.map((e) => e.p))
  const best = cycles.reduce((a, b) => (weakest(b) > weakest(a) ? b : a))
  return best.map(({ from, to, p }) => ({ from, to, p }))
}

/** 面数の呼び名 (6 面 → "d6") */
export const dieType = (faces: Faces) => `d${faces.length}`

export const parseFaces = (text: string): number[] | null => {
  const parts = text.split(/[\s,、]+/).filter((s) => s !== '')
  if (parts.length < MIN_FACES || parts.length > MAX_FACES) return null
  const nums = parts.map(Number)
  return nums.every(Number.isInteger) ? nums : null
}

/** 再現できる乱数 (seed が同じなら同じ出目の列) */
export const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const roll = (faces: Faces, rand: () => number) =>
  faces[Math.floor(rand() * faces.length)]

export type Roll = { a: number; b: number }

export const rollPair = (
  a: Faces,
  b: Faces,
  count: number,
  rand: () => number
): Roll[] =>
  Array.from({ length: count }, () => ({ a: roll(a, rand), b: roll(b, rand) }))

// 10 万回 × 組の数を回すので、出目の配列を作らずに数えるだけにする
const simulateDuel = (
  a: Faces,
  b: Faces,
  rolls: number,
  rand: () => number
): Duel => {
  let win = 0
  let lose = 0
  for (let i = 0; i < rolls; i++) {
    const x = roll(a, rand)
    const y = roll(b, rand)
    if (x > y) win++
    else if (x < y) lose++
  }
  return { win, lose, tie: rolls - win - lose, total: rolls }
}

/** 組 (i, j) ごとに rolls 回ずつ振った実測。i > j 側は i < j の結果を裏返して埋める */
export const simulateMatrix = (
  dice: readonly Faces[],
  rolls: number,
  seed: number
): Duel[][] => {
  const rand = mulberry32(seed)
  const upper = dice.map((a, i) =>
    dice.map((b, j) => (i < j ? simulateDuel(a, b, rolls, rand) : null))
  )
  return dice.map((_, i) =>
    dice.map((_, j) => {
      if (i === j) return { win: 0, lose: 0, tie: rolls, total: rolls }
      const d = i < j ? upper[i][j] : upper[j][i]
      if (d === null) throw new Error(`simulateMatrix: 組 ${i}-${j} が未計算`)
      return i < j ? d : flip(d)
    })
  )
}

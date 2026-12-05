// 面数の違うサイコロ (d4 / d6 / d8 / d12 / d20) を混ぜて、すくみの勝率をどこまで上げられるかを焼きなましで探す。
// 総当たりは d20 が入ると組合せが爆発するので、目の値を 1 つずつ動かす局所探索を何度もやり直す。
// 使い方: node scripts/nontransitive-dice-mixed.ts <mode>
//   ceiling   … 面数を多くしても最も弱い矢印が上限 (3 すくみ 0.618 / 4 すくみ 2/3) を超えないことを確かめる
//   mixed3    … 種類の違う 3 個で 3 すくみ
//   mixed4    … 種類の違う 4 個で 4 すくみ
//   lopsided  … 1 本だけ 1/2 をわずかに超えればよいとして、残り 3 本をどこまで強くできるか
type Die = number[]
type Dice = Die[]
type Score = (edges: number[], dice: Dice) => number
type Result = { dice: Dice; edges: number[]; score: number }

const DIE_TYPES = [4, 6, 8, 12, 20]
// 目の値の上限。勝ち負けは大小の順番だけで決まるので、出力時に順位へ詰め直す
const MAX_VALUE = 40

const mulberry32 = (seed: number) => {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const winRate = (a: Die, b: Die) => {
  let wins = 0
  for (const x of a) for (const y of b) if (x > y) wins++
  return wins / (a.length * b.length)
}

const cycleEdges = (dice: Dice) =>
  dice.map((d, i) => winRate(d, dice[(i + 1) % dice.length]))

const minOf = (xs: number[]) => Math.min(...xs)
const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

// 最も弱い矢印を最大化。平均を少し足すのは、min が平らな所で動く方向を作るため
const scoreMin: Score = (edges) => minOf(edges) + 0.01 * meanOf(edges)

// 最後の 1 本は 1/2 を超えるだけでよく、残りの最弱を最大化
const scoreLopsided: Score = (edges) => {
  const weak = edges[edges.length - 1]
  const rest = edges.slice(0, -1)
  return weak > 0.5 ? minOf(rest) + 0.01 * meanOf(rest) : weak - 1
}

// 最弱の矢印が target 以上を満たした上で、使う値の種類を減らす (見本として読みやすくする)
const distinctValues = (dice: Dice) => new Set(dice.flat()).size
const scoreSimple =
  (target: number, base: Score): Score =>
  (edges, dice) => {
    const s = base(edges, dice)
    return s >= target
      ? 1 - distinctValues(dice) / 1000 + meanOf(edges) / 1e5
      : s - 1
  }

const randomDice = (sizes: number[], rand: () => number): Dice =>
  sizes.map((n) =>
    Array.from({ length: n }, () => Math.floor(rand() * (MAX_VALUE + 1)))
  )

const mutate = (dice: Dice, rand: () => number): Dice => {
  const k = Math.floor(rand() * dice.length)
  const f = Math.floor(rand() * dice[k].length)
  const jump = rand() < 0.3
  const step = Math.ceil(rand() * 3) * (rand() < 0.5 ? -1 : 1)
  const old = dice[k][f]
  const v = jump ? Math.floor(rand() * (MAX_VALUE + 1)) : old + step
  const clamped = Math.max(0, Math.min(MAX_VALUE, v))
  return dice.map((d, i) =>
    i === k ? d.map((x, j) => (j === f ? clamped : x)) : d
  )
}

const anneal = (
  sizes: number[],
  score: Score,
  seed: number,
  iterations: number
): Result => {
  const rand = mulberry32(seed)
  const T0 = 0.05
  const T1 = 0.0002
  const start = randomDice(sizes, rand)
  const init = { dice: start, edges: cycleEdges(start) }
  let cur = { ...init, score: score(init.edges, init.dice) }
  let best = cur
  for (let it = 0; it < iterations; it++) {
    const temp = T0 * (T1 / T0) ** (it / iterations)
    const dice = mutate(cur.dice, rand)
    const edges = cycleEdges(dice)
    const next = { dice, edges, score: score(edges, dice) }
    const delta = next.score - cur.score
    if (delta >= 0 || rand() < Math.exp(delta / temp)) cur = next
    if (cur.score > best.score) best = cur
  }
  return best
}

const bestOf = (
  sizes: number[],
  score: Score,
  restarts: number,
  iterations: number
) =>
  Array.from({ length: restarts }, (_, r) =>
    anneal(sizes, score, 1000 + r * 7919, iterations)
  ).reduce((a, b) => (b.score > a.score ? b : a))

// 全サイコロの目を通しの順位に置き換える (大小関係と引き分けはそのまま)
const compress = (dice: Dice): Dice => {
  const values = [...new Set(dice.flat())].sort((a, b) => a - b)
  return dice.map((d) => d.map((v) => values.indexOf(v)).sort((a, b) => a - b))
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
const fraction = (p: number, total: number) => {
  const wins = Math.round(p * total)
  const g = gcd(wins, total)
  return `${wins / g}/${total / g}`
}

const report = (label: string, r: Result) => {
  const dice = compress(r.dice)
  const edges = dice.map((d, i) => {
    const e = dice[(i + 1) % dice.length]
    return `${fraction(winRate(d, e), d.length * e.length)}=${winRate(d, e).toFixed(3)}`
  })
  console.log(`${label}  min=${minOf(cycleEdges(dice)).toFixed(4)}`)
  console.log(`  edges: ${edges.join('  ')}`)
  for (const d of dice) console.log(`  d${d.length}: [${d.join(',')}]`)
}

const permutations = <T>(xs: T[]): T[][] =>
  xs.length <= 1
    ? [xs]
    : xs.flatMap((x, i) =>
        permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [
          x,
          ...p,
        ])
      )

const combinations = <T>(xs: T[], k: number): T[][] =>
  k === 0
    ? [[]]
    : xs.length < k
      ? []
      : [
          ...combinations(xs.slice(1), k - 1).map((c) => [xs[0], ...c]),
          ...combinations(xs.slice(1), k),
        ]

// 先頭を固定した並べ方。逆回りは目の符号を反転すれば同じなので重複するが、探索の揺らぎ対策で両方回す
const cyclicOrders = (sizes: number[]) =>
  permutations(sizes.slice(1)).map((p) => [sizes[0], ...p])

const searchMixed = (n: number, score: Score, iterations: number) => {
  const results = combinations(DIE_TYPES, n).flatMap((combo) =>
    cyclicOrders(combo).map((sizes) => ({
      sizes,
      result: bestOf(sizes, score, 3, iterations),
    }))
  )
  const sorted = [...results].sort((a, b) => b.result.score - a.result.score)
  for (const { sizes, result } of sorted.slice(0, 6))
    report(sizes.map((s) => `d${s}`).join(' → '), result)
}

// d4〜d20 の 5 種類を全部使う 5 すくみ。並べ方で読みやすさが変わるので mixed5 で 2/3 に届いた並びを全部試す
const FIVE_TARGETS = (base: Score): [number[], number, Score][] =>
  [
    [4, 6, 8, 12, 20],
    [4, 8, 12, 20, 6],
    [4, 20, 6, 8, 12],
    [4, 6, 20, 8, 12],
    [4, 8, 20, 12, 6],
    [4, 20, 12, 8, 6],
  ].map((sizes) => [sizes, 2 / 3, base])

const mode = process.argv[2] ?? 'ceiling'
if (mode === 'ceiling') {
  // 個数を増やすと上限は 3/4 へ近づくが超えない (Usiskin 1964)。6 個まで確かめる
  for (const n of [3, 4, 5, 6])
    report(
      `${n} すくみ d24×${n}`,
      bestOf(
        Array.from({ length: n }, () => 24),
        scoreMin,
        4,
        150000
      )
    )
} else if (mode === 'mixed3') {
  searchMixed(3, scoreMin, 40000)
} else if (mode === 'mixed4') {
  searchMixed(4, scoreMin, 40000)
} else if (mode === 'lopsided') {
  report('d6×4 (1 本だけ弱く)', bestOf([6, 6, 6, 6], scoreLopsided, 6, 80000))
  searchMixed(4, scoreLopsided, 40000)
} else if (mode === 'mixed5') {
  searchMixed(5, scoreMin, 60000)
} else if (mode === 'simple') {
  const plain: Score = (edges) => minOf(edges)
  const lopsidedRest: Score = (edges) =>
    edges[edges.length - 1] > 0.5 ? minOf(edges.slice(0, -1)) : 0
  const TARGETS: [number[], number, Score][] = [
    [[4, 6, 8, 12], 2 / 3, plain],
    [[6, 8, 12, 20], 2 / 3, plain],
    [[6, 20, 12], 29 / 48, plain],
    [[4, 6, 20, 8], 23 / 32, lopsidedRest],
  ]
  const only = process.argv[3]
  const picked =
    only === '5' ? FIVE_TARGETS(plain) : only === undefined ? TARGETS : []
  for (const [sizes, target, base] of picked)
    report(
      sizes.map((s) => `d${s}`).join(' → '),
      bestOf(sizes, scoreSimple(target - 1e-9, base), 6, 120000)
    )
} else {
  throw new Error(`未知の mode: ${mode}`)
}

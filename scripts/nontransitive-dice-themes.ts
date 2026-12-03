// 数字の並びに「特徴」の縛りを付けた 6 面サイコロで、3 すくみ / 4 すくみを総当たりで探す。
// 勝ち負けは数の大小の順番だけで決まるので、素数・平方数・連番のような「使う数」の縛りは
// 「合計 (= 期待値) が同じ」と組み合わせて意味を持たせる。
// 使い方: node scripts/nontransitive-dice-themes.ts [theme-id ...]
//   各 (theme, n) について「最も弱い矢印の勝ち数が最大」の組を、引き分けあり / 無しで 1 つずつ出す
const OUTCOMES = 36

type Die = number[]
type Found = { score: number; dice: Die[]; wins: number[] }
type Theme = {
  id: string
  sizes: number[]
  candidates: () => Die[]
  isSameSum?: boolean
  isDisjoint?: boolean
}

const sum = (d: Die) => d.reduce((a, b) => a + b, 0)
const range = (lo: number, hi: number) =>
  Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)

const multisets = (pool: number[], size: number, from = 0): Die[] =>
  size === 0
    ? [[]]
    : pool
        .slice(from)
        .flatMap((v, i) =>
          multisets(pool, size - 1, from + i).map((rest) => [v, ...rest])
        )

const subsets = (pool: number[], size: number, from = 0): Die[] =>
  size === 0
    ? [[]]
    : pool
        .slice(from)
        .flatMap((v, i) =>
          subsets(pool, size - 1, from + i + 1).map((rest) => [v, ...rest])
        )

const PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
  73, 79,
]
const SQUARES = [0, 1, 4, 9, 16, 25, 36]

// 低い 3 面と高い 3 面がそれぞれ等差で、読むと 低高低高低高 と交互になる (1,5,2,6,3,7 等)
const zigzag = (): Die[] =>
  range(0, 9).flatMap((lo) =>
    range(0, 3).flatMap((s1) =>
      range(0, 3).flatMap((s2) =>
        range(lo + 2 * s1 + 1, 16).map((hi) => [
          lo,
          hi,
          lo + s1,
          hi + s2,
          lo + 2 * s1,
          hi + 2 * s2,
        ])
      )
    )
  )

// 6 面が a, a+d, …, a+5d
const arithmetic = (): Die[] =>
  range(0, 15).flatMap((a) =>
    range(0, 5).map((d) => range(0, 5).map((i) => a + d * i))
  )

export const THEMES: Theme[] = [
  { id: 'zigzag', sizes: [3, 4], candidates: zigzag },
  { id: 'arithmetic', sizes: [3, 4], candidates: arithmetic },
  {
    id: 'prime',
    sizes: [3, 4],
    candidates: () => multisets(PRIMES.slice(0, 8), 6),
    isSameSum: true,
  },
  {
    id: 'prime-distinct',
    sizes: [3],
    candidates: () => subsets(PRIMES, 6),
    isSameSum: true,
    isDisjoint: true,
  },
  {
    id: 'square',
    sizes: [3, 4],
    candidates: () => multisets(SQUARES, 6),
    isSameSum: true,
  },
  {
    id: 'serial-18',
    sizes: [3],
    candidates: () => subsets(range(1, 18), 6),
    isSameSum: true,
    isDisjoint: true,
  },
  {
    id: 'serial-24',
    sizes: [4],
    // 4 個で 1〜24 を使い切るなら合計は 1 個 75
    candidates: () => subsets(range(1, 24), 6).filter((d) => sum(d) === 75),
    isSameSum: true,
    isDisjoint: true,
  },
]

const duel = (a: Die, b: Die) => {
  let win = 0
  let lose = 0
  for (const x of a)
    for (const y of b) {
      if (x > y) win++
      else if (x < y) lose++
    }
  return { win, lose }
}

const overlaps = (a: Die, b: Die) => a.some((x) => b.includes(x))

type Options = { n: number; isDisjoint: boolean; isTieFree: boolean }

// 1 グループ (合計が同じ等) の中で n 個の巡回を総当たりし、最も弱い矢印が最大のものを返す
const searchGroup = (group: Die[], opt: Options, best: Found | null) => {
  const win = group.map((a) =>
    group.map((b) => {
      const d = duel(a, b)
      const isTieOk = !opt.isTieFree || d.win + d.lose === OUTCOMES
      return d.win > d.lose && isTieOk ? d.win : 0
    })
  )
  let top = best
  const walk = (path: number[], edges: number[]) => {
    const last = path[path.length - 1]
    if (path.length === opt.n) {
      const back = win[last][path[0]]
      if (back === 0) return
      const all = [...edges, back]
      const score = Math.min(...all)
      if (top === null || score > top.score)
        top = { score, dice: path.map((i) => group[i]), wins: all }
      return
    }
    // 巡回の回転を重複して数えないよう、先頭を最小の番号に固定する
    for (let next = path[0] + 1; next < group.length; next++) {
      const e = win[last][next]
      if (e === 0 || path.includes(next)) continue
      if (top !== null && e <= top.score) continue
      if (opt.isDisjoint && path.some((i) => overlaps(group[i], group[next])))
        continue
      walk([...path, next], [...edges, e])
    }
  }
  for (let start = 0; start < group.length; start++) walk([start], [])
  return top
}

const searchTheme = (theme: Theme, n: number, isTieFree: boolean) => {
  const all = theme.candidates()
  const groups = theme.isSameSum
    ? [...Map.groupBy(all, sum).values()].filter((g) => g.length >= n)
    : [all]
  const opt = { n, isDisjoint: theme.isDisjoint ?? false, isTieFree }
  return groups.reduce<Found | null>((b, g) => searchGroup(g, opt, b), null)
}

const show = (r: Found | null) =>
  r
    ? `${r.score}/36 ${JSON.stringify(r.dice)} wins=${r.wins} sums=${r.dice.map(sum)}`
    : 'なし'

const ids = process.argv.slice(2)
const targets =
  ids.length > 0 ? THEMES.filter((t) => ids.includes(t.id)) : THEMES
for (const theme of targets) {
  for (const n of theme.sizes) {
    for (const isTieFree of [false, true]) {
      const t0 = Date.now()
      const r = searchTheme(theme, n, isTieFree)
      const tie = isTieFree ? '引き分け無し' : '引き分けあり'
      console.log(
        `[${theme.id}] ${n} すくみ ${tie}: ${show(r)} (${Date.now() - t0}ms)`
      )
    }
  }
}

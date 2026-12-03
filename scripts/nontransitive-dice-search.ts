// 6 面サイコロを値 {0..k-1} だけで作るとき、n 個のすくみ (A>B>...>A) が作れるかを総当たりで調べる。
// 「勝ち越し」= 勝ち > 負け。最も弱い矢印の勝ち数 (36 通り中) が最大になる組を出す。
// 使い方: node scripts/nontransitive-dice-search.ts            (n=3,4 の最少の種類を探す)
//         node scripts/nontransitive-dice-search.ts 3 6        (n=3, k=6 の引き分け無しの最良)
const FACES = 6
const OUTCOMES = FACES * FACES

type Best = { score: number; dice: number[][]; wins: number[] }

const multisets = (k: number, size: number, min = 0): number[][] =>
  size === 0
    ? [[]]
    : Array.from({ length: k - min }, (_, i) => min + i).flatMap((v) =>
        multisets(k, size - 1, v).map((rest) => [v, ...rest])
      )

const duel = (a: number[], b: number[]) => {
  const count = (cmp: (x: number, y: number) => boolean) =>
    a.reduce((s, x) => s + b.filter((y) => cmp(x, y)).length, 0)
  return { wins: count((x, y) => x > y), loses: count((x, y) => x < y) }
}

const search = (k: number, n: number, isTieFree: boolean): Best | null => {
  const all = multisets(k, FACES)
  // win[i][j] = i が j に勝ち越すときの勝ち数、勝ち越さなければ 0
  const win = all.map((a) =>
    all.map((b) => {
      const d = duel(a, b)
      const isTieOk = !isTieFree || d.wins + d.loses === OUTCOMES
      return d.wins > d.loses && isTieOk ? d.wins : 0
    })
  )
  let best: Best | null = null
  const walk = (path: number[], wins: number[]) => {
    const last = path[path.length - 1]
    if (path.length === n) {
      const back = win[last][path[0]]
      if (back === 0) return
      const edges = [...wins, back]
      const score = Math.min(...edges)
      if (best === null || score > best.score)
        best = { score, dice: path.map((i) => all[i]), wins: edges }
      return
    }
    // 巡回の回転を重複して数えないよう、先頭を最小の番号に固定する
    for (let next = path[0] + 1; next < all.length; next++) {
      if (win[last][next] === 0 || path.includes(next)) continue
      if (best !== null && win[last][next] <= best.score) continue
      walk([...path, next], [...wins, win[last][next]])
    }
  }
  for (let start = 0; start < all.length; start++) walk([start], [])
  return best
}

const show = (r: Best | null) =>
  r ? `${r.score}/36 ${JSON.stringify(r.dice)} wins=${r.wins}` : 'なし'

const [argN, argK] = process.argv.slice(2).map(Number)
if (argN) {
  console.log(
    `${argN} すくみ 値 ${argK} 種 引き分け無し:`,
    show(search(argK, argN, true))
  )
} else {
  for (const n of [3, 4]) {
    for (const isTieFree of [false, true]) {
      // 見つかった最初の k が最少の種類
      for (let k = 2; k <= 7; k++) {
        const r = search(k, n, isTieFree)
        const tie = isTieFree ? '引き分け無し' : '引き分けあり'
        console.log(`${n} すくみ ${tie} 値 ${k} 種:`, show(r))
        if (r) break
      }
    }
  }
}

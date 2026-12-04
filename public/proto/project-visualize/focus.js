// 変更把握モードで「何を描くか」を決める。
// 表示するノード数に上限 (budget) を設け、起点から呼び出し関係を k 段たどった範囲だけを残す。
// 表示量がリポジトリの大きさではなく、変更の大きさで決まるようにするのが目的

// 起点 / 1 段先 / 2 段先 / 範囲外 の角度の取り分
const LEVEL_WEIGHT = [7, 3, 1.6]
const COLLAPSED_WEIGHT = 0.06
const RECENT_FALLBACK_COUNT = 12

export const findHubs = (model, threshold) =>
  new Set(
    threshold > 0
      ? model.fns
          .filter((fn) => model.fanIn[fn.index] >= threshold)
          .map((fn) => fn.index)
      : []
  )

const changedSeeds = (model) =>
  model.fns.filter((fn) => fn.status !== 'same').map((fn) => fn.index)

// 差分が無いときは、最近書き換えられた関数を起点にする
const recentSeeds = (model) =>
  [...model.fns]
    .sort((a, b) => b.modified - a.modified)
    .slice(0, RECENT_FALLBACK_COUNT)
    .map((fn) => fn.index)

export const seedsOf = (model, selected) => {
  if (selected >= 0) return { seeds: [selected], source: 'selected' }
  const changed = changedSeeds(model)
  return changed.length > 0
    ? { seeds: changed, source: 'diff' }
    : { seeds: recentSeeds(model), source: 'recent' }
}

// 起点からの距離を幅優先で求める。ハブ (多くの関数から呼ばれる関数) は通り抜けない。
// 通り抜けると logger や Layout を経由してほぼ全関数が 2 段以内に入ってしまうため
const distances = (model, seeds, maxHops, hubs) => {
  const dist = new Int16Array(model.fns.length).fill(-1)
  const seedSet = new Set(seeds)
  let frontier = seeds.filter((i) => dist[i] === -1)
  frontier.forEach((i) => {
    dist[i] = 0
  })
  for (let hop = 1; hop <= maxHops && frontier.length > 0; hop++) {
    const next = []
    for (const i of frontier) {
      if (hubs.has(i) && !seedSet.has(i)) continue
      for (const edge of [...model.outgoing[i], ...model.incoming[i]]) {
        const j = edge.from === i ? edge.to : edge.from
        if (dist[j] !== -1) continue
        dist[j] = hop
        next.push(j)
      }
    }
    frontier = next
  }
  return dist
}

export const computeFocus = (model, { selected, hops, budget, hubs }) => {
  const { seeds, source } = seedsOf(model, selected)
  const dist = distances(model, seeds, hops, hubs)
  const degree = (i) => model.fanIn[i] + model.fanOut[i]
  const reached = model.fns
    .map((fn) => fn.index)
    .filter((i) => dist[i] >= 0)
    .sort((a, b) => dist[a] - dist[b] || degree(b) - degree(a))
  const shown = new Set(reached.slice(0, budget))
  const level = Int16Array.from(dist, (d, i) => (shown.has(i) ? d : -1))
  const weights = Float32Array.from(level, (lv) =>
    lv >= 0 ? LEVEL_WEIGHT[Math.min(lv, 2)] : COLLAPSED_WEIGHT
  )
  return {
    seeds,
    source,
    level,
    weights,
    reached: reached.length,
    shown: shown.size,
  }
}

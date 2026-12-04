// 放射状の配置と、束ねた辺の曲線。
// アニメーション中は毎フレーム全ノードの角度を計算し直すので、
// 配列は作り直さず typed array を使い回す (GC の停止でカクつくのを避ける)

const TAU = Math.PI * 2
const START_ANGLE = -Math.PI / 2
// 最上位ディレクトリの切れ目だけ隙間を大きく取り、構造の区切りを見せる
const GAP_BY_DEPTH = [0.045, 0.006]

export const createGeometry = (model) => ({
  angle: new Float64Array(model.nodes.length),
  span: new Float64Array(model.nodes.length),
  gapTotal: model.nodes.reduce(
    (sum, node) =>
      sum +
      (GAP_BY_DEPTH[node.depth] ?? 0) * Math.max(node.children.length - 1, 0),
    0
  ),
})

// weights[fnIndex] の比で外周の角度を配分する。順序は木の DFS 順で固定
export const layoutAngles = (model, geo, weights) => {
  const totalWeight = model.leafOrder.reduce(
    (sum, nid) => sum + weights[model.nodes[nid].fnIndex],
    0
  )
  const unit = (TAU - geo.gapTotal) / Math.max(totalWeight, 1e-9)
  let cursor = START_ANGLE
  const visit = (nid) => {
    const node = model.nodes[nid]
    if (node.type === 'fn') {
      const span = weights[node.fnIndex] * unit
      geo.angle[nid] = cursor + span / 2
      geo.span[nid] = span
      cursor += span
      return
    }
    const start = cursor
    const gap = GAP_BY_DEPTH[node.depth] ?? 0
    node.children.forEach((child, k) => {
      if (k > 0) cursor += gap
      visit(child)
    })
    geo.angle[nid] = (start + cursor) / 2
    geo.span[nid] = cursor - start
  }
  visit(0)
}

export const pointOf = (model, geo, view, nid) => {
  const r = model.radiusNorm[nid] * view.radius
  const a = geo.angle[nid]
  return [view.cx + r * Math.cos(a), view.cy + r * Math.sin(a)]
}

const MAX_PATH = 64
const xs = new Float64Array(MAX_PATH)
const ys = new Float64Array(MAX_PATH)

// d3 の curveBasis と同じ一様 B-spline
const traceBasis = (ctx, n) => {
  ctx.moveTo(xs[0], ys[0])
  if (n < 3) {
    ctx.lineTo(xs[n - 1], ys[n - 1])
    return
  }
  ctx.lineTo((5 * xs[0] + xs[1]) / 6, (5 * ys[0] + ys[1]) / 6)
  for (let k = 2; k <= n; k++) {
    const a = k - 2
    const b = k - 1
    const c = Math.min(k, n - 1)
    ctx.bezierCurveTo(
      (2 * xs[a] + xs[b]) / 3,
      (2 * ys[a] + ys[b]) / 3,
      (xs[a] + 2 * xs[b]) / 3,
      (ys[a] + 2 * ys[b]) / 3,
      (xs[a] + 4 * xs[b] + xs[c]) / 6,
      (ys[a] + 4 * ys[b] + ys[c]) / 6
    )
  }
  ctx.lineTo(xs[n - 1], ys[n - 1])
}

// 階層的エッジバンドル (Holten 2006)。beta=1 で木の経路どおりに強く束ね、0 で直線になる
export const traceBundle = (ctx, model, geo, view, path, beta) => {
  const n = Math.min(path.length, MAX_PATH)
  for (let i = 0; i < n; i++) {
    const nid = path[i]
    const r = model.radiusNorm[nid] * view.radius
    xs[i] = view.cx + r * Math.cos(geo.angle[nid])
    ys[i] = view.cy + r * Math.sin(geo.angle[nid])
  }
  const x0 = xs[0]
  const y0 = ys[0]
  const dx = xs[n - 1] - x0
  const dy = ys[n - 1] - y0
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    xs[i] = beta * xs[i] + (1 - beta) * (x0 + t * dx)
    ys[i] = beta * ys[i] + (1 - beta) * (y0 + t * dy)
  }
  traceBasis(ctx, n)
}

// 外周付近の座標から、いちばん近い葉 (関数) を角度の二分探索で探す
export const pickLeaf = (model, geo, view, x, y, maxDistance) => {
  const dx = x - view.cx
  const dy = y - view.cy
  const dist = Math.hypot(dx, dy)
  if (Math.abs(dist - view.radius) > maxDistance) return -1
  let a = Math.atan2(dy, dx)
  if (a < START_ANGLE) a += TAU
  const order = model.leafOrder
  let lo = 0
  let hi = order.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (geo.angle[order[mid]] < a) lo = mid + 1
    else hi = mid
  }
  const candidates = [
    order[lo - 1],
    order[lo],
    order[(lo + 1) % order.length],
  ].filter((nid) => nid !== undefined)
  const angularGap = (nid) => {
    const diff = Math.abs(geo.angle[nid] - a)
    return Math.min(diff, TAU - diff) * view.radius
  }
  const best = candidates.reduce((acc, nid) =>
    angularGap(nid) < angularGap(acc) ? nid : acc
  )
  return angularGap(best) <= maxDistance ? model.nodes[best].fnIndex : -1
}

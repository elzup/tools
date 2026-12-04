import { pointOf, traceBundle } from './layout.js'
import { EDGE_ADDED, EDGE_REMOVED } from './model.js'
import {
  CALLEE_RGB,
  CALLER_RGB,
  COLLAPSED_RGB,
  isEffectful,
  lerp,
  mixRgb,
  NEUTRAL_EDGE_RGB,
  nodeRadius,
  rgba,
  STATUS_RGB,
} from './style.js'

const TAU = Math.PI * 2
const NO_DASH = []
const FLOW_DASH = [3, 9]
const REMOVED_DASH = [4, 4]
const COLLAPSED_NODE_RADIUS = 1.4
const LABEL_MAX_CHARS = 24

const nodeRgb = (scene, i) => {
  const { model, focus, params, artColors } = scene
  const fn = model.fns[i]
  const isShown = focus.level[i] >= 0
  const utility =
    isShown || fn.status !== 'same' ? STATUS_RGB[fn.status] : COLLAPSED_RGB
  return mixRgb(artColors[i], utility, params.colorMix)
}

const edgeStyle = (scene, edge) => {
  const { focus, params, hubs, hover, artColors, isFlow } = scene
  if (hover >= 0 && (edge.from === hover || edge.to === hover)) {
    return {
      rgb: edge.to === hover ? CALLER_RGB : CALLEE_RGB,
      alpha: 0.95,
      width: 1.8,
      dash: edge.status === EDGE_REMOVED ? REMOVED_DASH : NO_DASH,
      isTop: true,
    }
  }
  // ハブへの辺は描かず、ハブ側の輪で「多くから呼ばれている」ことだけを示す
  if (hubs.has(edge.to) && focus.level[edge.to] !== 0) return null
  const isFromShown = focus.level[edge.from] >= 0
  const isToShown = focus.level[edge.to] >= 0
  const alpha =
    isFromShown && isToShown
      ? params.focusEdgeAlpha
      : isFromShown || isToShown
        ? params.halfEdgeAlpha
        : params.contextEdgeAlpha
  if (edge.status === EDGE_REMOVED) {
    // 美術モードは「今の姿」を描くので、消えた辺は変更把握に寄せたときだけ現れる
    const removedAlpha = alpha * params.t
    if (removedAlpha < 0.01) return null
    return {
      rgb: STATUS_RGB.removed,
      alpha: removedAlpha,
      width: params.edgeWidth,
      dash: REMOVED_DASH,
      isTop: false,
    }
  }
  if (alpha < 0.004) return null
  const utilityRgb =
    edge.status === EDGE_ADDED ? STATUS_RGB.added : NEUTRAL_EDGE_RGB
  return {
    rgb: mixRgb(artColors[edge.from], utilityRgb, params.colorMix),
    alpha,
    width: params.edgeWidth,
    dash: isFlow ? FLOW_DASH : NO_DASH,
    isTop: false,
  }
}

const strokeEdge = (ctx, scene, index, style) => {
  const { model, geo, view, beta, flowOffset } = scene
  ctx.beginPath()
  traceBundle(ctx, model, geo, view, model.edgePaths[index], beta)
  ctx.strokeStyle = rgba(style.rgb, style.alpha)
  ctx.lineWidth = style.width
  ctx.setLineDash(style.dash)
  // 負のオフセットで破線が呼び出し元 → 呼び出し先へ流れる
  ctx.lineDashOffset = -flowOffset
  ctx.stroke()
}

const drawEdges = (ctx, scene) => {
  ctx.lineCap = 'round'
  const styled = scene.model.edges.map((edge) => edgeStyle(scene, edge))
  styled.forEach((style, k) => {
    if (style && !style.isTop) strokeEdge(ctx, scene, k, style)
  })
  styled.forEach((style, k) => {
    if (style?.isTop) strokeEdge(ctx, scene, k, style)
  })
  ctx.setLineDash(NO_DASH)
}

// 美術モードの形。分岐が多い (複雑な) 関数ほどとげが鋭くなる
const traceBlob = (ctx, x, y, r, fn, rotation) => {
  const points = 5 + Math.min(fn.cx, 15)
  const spike = Math.min(0.45, 0.07 * Math.log2(1 + fn.cx))
  for (let k = 0; k <= points * 2; k++) {
    const a = rotation + (k / (points * 2)) * TAU
    const rr = r * (k % 2 === 0 ? 1 + spike : 1 - spike)
    const px = x + rr * Math.cos(a)
    const py = y + rr * Math.sin(a)
    if (k === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

const ring = (ctx, x, y, r, rgb, alpha, dash) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.setLineDash(dash)
  ctx.lineWidth = 1.4
  ctx.strokeStyle = rgba(rgb, alpha)
  ctx.stroke()
  ctx.setLineDash(NO_DASH)
}

const drawNode = (ctx, scene, fn) => {
  const { model, geo, view, params, focus, hubs, hover, selected } = scene
  const i = fn.index
  const nid = model.leafNid[i]
  const presence = fn.status === 'removed' ? params.t : 1
  if (presence < 0.02) return
  const isShown = focus.level[i] >= 0
  const base = nodeRadius(fn)
  const r = lerp(base, isShown ? base : COLLAPSED_NODE_RADIUS, params.t)
  const [x, y] = pointOf(model, geo, view, nid)
  const rgb = nodeRgb(scene, i)

  if (params.glow > 0.01) {
    ctx.beginPath()
    ctx.arc(x, y, r * 2.6, 0, TAU)
    ctx.fillStyle = rgba(rgb, 0.1 * params.glow)
    ctx.fill()
  }
  ctx.beginPath()
  if (!params.isUtilityShape) traceBlob(ctx, x, y, r, fn, geo.angle[nid])
  else if (isEffectful(fn))
    ctx.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76)
  else ctx.arc(x, y, r, 0, TAU)

  const isHollow = params.isUtilityShape && !fn.exported && isShown
  if (isHollow) {
    ctx.fillStyle = rgba(params.background, 1)
    ctx.fill()
    ctx.lineWidth = 1.6
    ctx.strokeStyle = rgba(rgb, presence)
    ctx.stroke()
  } else {
    ctx.fillStyle = rgba(rgb, presence * 0.95)
    ctx.fill()
  }

  if (!isShown && params.t > 0.5) return
  if (fn.status === 'removed')
    ring(ctx, x, y, r + 2.5, STATUS_RGB.removed, presence, REMOVED_DASH)
  if (fn.status === 'signature')
    ring(ctx, x, y, r + 3, STATUS_RGB.signature, params.t, NO_DASH)
  if (hubs.has(i)) ring(ctx, x, y, r + 4, NEUTRAL_EDGE_RGB, 0.8, [2, 3])
  if (i === selected || i === hover)
    ring(ctx, x, y, r + 5.5, [255, 255, 255], 0.9, NO_DASH)
}

const displayName = (fn) => {
  const isGeneric = fn.name === 'default' || fn.name === '(module)'
  const base = fn.path
    .split('/')
    .pop()
    .replace(/\.(tsx?|jsx?)$/, '')
  const text = isGeneric ? `${base}:${fn.name}` : fn.name
  return text.length > LABEL_MAX_CHARS
    ? `${text.slice(0, LABEL_MAX_CHARS - 1)}…`
    : text
}

const radialText = (ctx, x, y, angle, text, isOutward) => {
  const isLeft = Math.cos(angle) < 0
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(isLeft ? angle + Math.PI : angle)
  ctx.textAlign = isLeft === isOutward ? 'right' : 'left'
  ctx.fillText(text, 0, 0)
  ctx.restore()
}

const drawLabels = (ctx, scene) => {
  const { model, geo, view, params, focus } = scene
  if (params.label < 0.02) return
  ctx.textBaseline = 'middle'
  for (const fn of model.fns) {
    const level = focus.level[fn.index]
    if (level < 0) continue
    const nid = model.leafNid[fn.index]
    const a = geo.angle[nid]
    const r = view.radius + nodeRadius(fn) + 7
    const isChanged = fn.status !== 'same'
    ctx.font = `${level === 0 ? 600 : 400} 11px system-ui, sans-serif`
    const rgb = isChanged ? STATUS_RGB[fn.status] : [201, 209, 217]
    ctx.fillStyle = rgba(rgb, params.label * (level === 0 ? 1 : 0.8))
    radialText(
      ctx,
      view.cx + r * Math.cos(a),
      view.cy + r * Math.sin(a),
      a,
      displayName(fn),
      true
    )
  }
}

// 表示中の関数を 2 つ以上含むファイルの名前を、円の内側のファイル節点の位置に置く。
// 1 つだけのファイルは外周の関数名と情報が重なり、ページが並ぶと内側が文字で埋まるので省く
const drawFileLabels = (ctx, scene) => {
  const { model, geo, view, params, focus } = scene
  if (params.label < 0.02) return
  const shownPerFile = model.fns
    .filter((fn) => focus.level[fn.index] >= 0)
    .map((fn) => model.nodes[model.leafNid[fn.index]].parent)
    .reduce(
      (counts, nid) => counts.set(nid, (counts.get(nid) ?? 0) + 1),
      new Map()
    )
  const fileNids = [...shownPerFile]
    .filter(([, count]) => count >= 2)
    .map(([nid]) => nid)
  ctx.font = '10px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = rgba(params.background, 0.9 * params.label)
  ctx.fillStyle = rgba([154, 163, 175], 0.85 * params.label)
  for (const nid of fileNids) {
    const node = model.nodes[nid]
    const name = node.name.replace(/\.(tsx?|jsx?)$/, '')
    const text = name === 'index' ? `${model.nodes[node.parent].name}/` : name
    const [x, y] = pointOf(model, geo, view, nid)
    const a = geo.angle[nid]
    const isLeft = Math.cos(a) < 0
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(isLeft ? a + Math.PI : a)
    ctx.textAlign = isLeft ? 'left' : 'right'
    ctx.strokeText(text, 0, 0)
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }
}

export const drawScene = (ctx, scene) => {
  const { view, params } = scene
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = rgba(params.background, 1)
  ctx.fillRect(0, 0, view.width, view.height)
  // 美術モードは加算合成で、辺が重なるほど明るくなる (密度がそのまま光の濃さになる)
  ctx.globalCompositeOperation = params.isAdditive ? 'lighter' : 'source-over'
  drawEdges(ctx, scene)
  for (const fn of scene.model.fns) drawNode(ctx, scene, fn)
  ctx.globalCompositeOperation = 'source-over'
  drawFileLabels(ctx, scene)
  drawLabels(ctx, scene)
}

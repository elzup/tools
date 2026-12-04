import { computeFocus, findHubs } from './focus.js'
import { createGeometry, layoutAngles, pickLeaf } from './layout.js'
import { buildModel } from './model.js'
import {
  focusHtml,
  hubHtml,
  legendHtml,
  metaHtml,
  searchResultsHtml,
  statsHtml,
  tooltipHtml,
} from './panel.js'
import { drawScene } from './render.js'
import { artRgb, lerp, modeParams } from './style.js'

const PRESETS = {
  art: { t: 0, beta: 0.9, hubThreshold: 0, isFlow: false },
  change: { t: 1, beta: 0.55, hubThreshold: 20, isFlow: false },
}
// 1 フレームで目標値へ近づく割合。0.14 で約 0.5 秒かけて落ち着く
const EASE = 0.14
const SETTLE_EPSILON = 1e-3
const FLOW_SPEED = 0.35
const PICK_DISTANCE = 14

const $ = (id) => document.getElementById(id)
const canvas = $('canvas')
const ctx = canvas.getContext('2d')
const tip = $('tip')

let app = null
let settings = { ...PRESETS.art, hops: 1, budget: 120, selected: -1, hover: -1 }
let anim = { t: PRESETS.art.t, beta: PRESETS.art.beta, flowOffset: 0 }
let view = { width: 0, height: 0, cx: 0, cy: 0, radius: 0 }
let rafId = 0

const requestDraw = () => {
  if (!rafId) rafId = requestAnimationFrame(frame)
}

const approach = (current, target) =>
  Math.abs(target - current) < SETTLE_EPSILON
    ? target
    : lerp(current, target, EASE)

// 角度の取り分は、絞り込みが変わったときにも滑らかに動かす (配置が飛ぶと変化を目で追えない)
const stepWeights = () => {
  const { model, focusWeights, weights, focus } = app
  let isMoving = false
  for (let i = 0; i < weights.length; i++) {
    const next = approach(focusWeights[i], focus.weights[i])
    if (next !== focusWeights[i]) isMoving = true
    focusWeights[i] = next
    const base = model.fns[i].status === 'removed' ? 0 : 1
    weights[i] = lerp(base, focusWeights[i], anim.t)
  }
  return isMoving
}

const frame = () => {
  rafId = 0
  if (!app) return
  const next = {
    t: approach(anim.t, settings.t),
    beta: approach(anim.beta, settings.beta),
    flowOffset: settings.isFlow
      ? anim.flowOffset + FLOW_SPEED
      : anim.flowOffset,
  }
  const isAnimating = next.t !== anim.t || next.beta !== anim.beta
  anim = next
  const isWeightMoving = stepWeights()
  const params = modeParams(anim.t)
  view = {
    ...view,
    radius: Math.max(40, Math.min(view.width, view.height) / 2 - params.margin),
  }
  layoutAngles(app.model, app.geo, app.weights)
  drawScene(ctx, {
    ...app,
    view,
    params,
    beta: anim.beta,
    flowOffset: anim.flowOffset,
    isFlow: settings.isFlow,
    hover: settings.hover,
    selected: settings.selected,
  })
  if (isAnimating) syncLegend()
  if (isAnimating || isWeightMoving || settings.isFlow) requestDraw()
}

const resize = () => {
  const rect = canvas.parentElement.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(rect.height * dpr)
  canvas.style.width = `${rect.width}px`
  canvas.style.height = `${rect.height}px`
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  view = {
    ...view,
    width: rect.width,
    height: rect.height,
    cx: rect.width / 2,
    cy: rect.height / 2,
  }
  requestDraw()
}

let legendMode = ''
const syncLegend = () => {
  const mode = anim.t < 0.5 ? 'art' : 'utility'
  if (mode === legendMode) return
  legendMode = mode
  $('legend').innerHTML = legendHtml(anim.t)
}

const syncControls = () => {
  $('t').value = String(settings.t)
  $('beta').value = String(settings.beta)
  $('beta-out').textContent = settings.beta.toFixed(2)
  $('flow').checked = settings.isFlow
  $('budget').value = String(settings.budget)
  $('budget-out').textContent = String(settings.budget)
  $('hub').value = String(settings.hubThreshold)
  for (const button of document.querySelectorAll('[data-hops]'))
    button.classList.toggle(
      'is-on',
      Number(button.dataset.hops) === settings.hops
    )
  $('preset-art').classList.toggle('is-on', settings.t === 0)
  $('preset-change').classList.toggle('is-on', settings.t === 1)
  $('clear-selection').disabled = settings.selected < 0
}

const refocus = () => {
  if (!app) return
  const hubs = findHubs(app.model, settings.hubThreshold)
  const focus = computeFocus(app.model, {
    selected: settings.selected,
    hops: settings.hops,
    budget: settings.budget,
    hubs,
  })
  app = { ...app, hubs, focus }
  $('focus-info').innerHTML = focusHtml(app.model, focus)
  $('hub-out').textContent = hubHtml(settings.hubThreshold, hubs.size)
  requestDraw()
}

const update = (patch, { shouldRefocus = false } = {}) => {
  settings = { ...settings, ...patch }
  syncControls()
  if (shouldRefocus) refocus()
  requestDraw()
}

const load = (data) => {
  const model = buildModel(data)
  app = {
    model,
    geo: createGeometry(model),
    artColors: model.fns.map((fn) => artRgb(model.bornRank[fn.index])),
    weights: new Float32Array(model.fns.length).fill(1),
    focusWeights: new Float32Array(model.fns.length).fill(1),
  }
  settings = { ...settings, selected: -1, hover: -1 }
  $('meta').innerHTML = metaHtml(model)
  $('stats').innerHTML = statsHtml(model)
  legendMode = ''
  syncLegend()
  syncControls()
  refocus()
}

const showTip = (index, x, y) => {
  if (index < 0) {
    tip.hidden = true
    return
  }
  tip.innerHTML = tooltipHtml(app.model, index)
  tip.hidden = false
  const isRightHalf = x > view.width / 2
  tip.style.left = isRightHalf ? '' : `${x + 16}px`
  tip.style.right = isRightHalf ? `${view.width - x + 16}px` : ''
  tip.style.top = `${Math.min(y + 12, view.height - tip.offsetHeight - 8)}px`
}

const pointerIndex = (event) => {
  const rect = canvas.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  return {
    x,
    y,
    index: app ? pickLeaf(app.model, app.geo, view, x, y, PICK_DISTANCE) : -1,
  }
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y, index } = pointerIndex(event)
  showTip(index, x, y)
  if (index !== settings.hover) update({ hover: index })
})
canvas.addEventListener('pointerleave', () => {
  showTip(-1, 0, 0)
  update({ hover: -1 })
})
canvas.addEventListener('click', (event) => {
  const { index } = pointerIndex(event)
  update(
    { selected: index === settings.selected ? -1 : index },
    { shouldRefocus: true }
  )
})

$('preset-art').addEventListener('click', () =>
  update(PRESETS.art, { shouldRefocus: true })
)
$('preset-change').addEventListener('click', () =>
  update(PRESETS.change, { shouldRefocus: true })
)
$('t').addEventListener('input', (e) => update({ t: Number(e.target.value) }))
$('beta').addEventListener('input', (e) =>
  update({ beta: Number(e.target.value) })
)
$('flow').addEventListener('change', (e) =>
  update({ isFlow: e.target.checked })
)
$('budget').addEventListener('input', (e) =>
  update({ budget: Number(e.target.value) }, { shouldRefocus: true })
)
$('hub').addEventListener('input', (e) =>
  update({ hubThreshold: Number(e.target.value) }, { shouldRefocus: true })
)
for (const button of document.querySelectorAll('[data-hops]'))
  button.addEventListener('click', () =>
    update({ hops: Number(button.dataset.hops) }, { shouldRefocus: true })
  )
$('clear-selection').addEventListener('click', () =>
  update({ selected: -1 }, { shouldRefocus: true })
)
$('search').addEventListener('input', (e) => {
  $('search-results').innerHTML = app
    ? searchResultsHtml(app.model, e.target.value)
    : ''
})
$('search-results').addEventListener('click', (e) => {
  const button = e.target.closest('[data-index]')
  if (button)
    update({ selected: Number(button.dataset.index) }, { shouldRefocus: true })
})
$('file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    load(JSON.parse(await file.text()))
  } catch (error) {
    $('stats').textContent = `読み込めませんでした: ${error.message}`
  }
})

new ResizeObserver(resize).observe(canvas.parentElement)

const DATA_URL = './project-visualize/graph.json'
fetch(DATA_URL)
  .then((res) => {
    if (!res.ok) throw new Error(`${DATA_URL}: HTTP ${res.status}`)
    return res.json()
  })
  .then(load)
  .catch((error) => {
    $('stats').textContent =
      `graph.json を読み込めませんでした (${error.message})`
  })

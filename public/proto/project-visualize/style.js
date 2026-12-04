// 美術 (t=0) ↔ 変更把握 (t=1) の見た目の割り当て。
// データと配置は両モード共通で、ここで決める「どの属性をどの見た目に載せるか」だけが変わる

export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const lerp = (a, b, t) => a + (b - a) * t
export const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}
export const mixRgb = (a, b, t) => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]
export const rgba = (rgb, alpha) =>
  `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${alpha})`

export const modeParams = (t) => ({
  t,
  // 範囲外どうしを結ぶ辺。美術では密度そのものが模様なので残し、変更把握ではほぼ消す
  contextEdgeAlpha: lerp(0.2, 0.018, t),
  // 片側だけが表示範囲にある辺 (「この先に繋がっている」の手掛かり)
  halfEdgeAlpha: lerp(0.2, 0.16, t),
  focusEdgeAlpha: lerp(0.2, 0.8, t),
  edgeWidth: lerp(0.8, 1.2, t),
  colorMix: smoothstep(0.25, 0.75, t),
  label: smoothstep(0.55, 0.9, t),
  glow: 1 - smoothstep(0, 0.6, t),
  isAdditive: t < 0.5,
  isUtilityShape: t >= 0.5,
  background: mixRgb([5, 6, 10], [20, 23, 28], t),
  margin: lerp(28, 150, t),
})

// 生まれた時期 (古い → 新しい) の色。藍 → 青緑 → 琥珀 → 桃
const ART_STOPS = [
  [88, 86, 214],
  [40, 178, 196],
  [242, 190, 74],
  [255, 92, 142],
]

export const artRgb = (rank) => {
  const scaled = clamp01(rank) * (ART_STOPS.length - 1)
  const i = Math.min(Math.floor(scaled), ART_STOPS.length - 2)
  return mixRgb(ART_STOPS[i], ART_STOPS[i + 1], scaled - i)
}

export const STATUS_RGB = {
  same: [203, 213, 225],
  added: [74, 222, 128],
  modified: [251, 191, 36],
  signature: [249, 115, 22],
  moved: [167, 139, 250],
  removed: [248, 113, 113],
}
export const COLLAPSED_RGB = [71, 80, 94]
export const NEUTRAL_EDGE_RGB = [148, 163, 184]
export const CALLER_RGB = [56, 189, 248]
export const CALLEE_RGB = [244, 114, 182]

export const STATUS_LABEL = {
  same: '変更なし',
  added: '追加',
  modified: '本体の変更',
  signature: 'シグネチャの変更',
  moved: '移動・改名',
  removed: '削除',
}

export const EFFECT_LABEL = {
  async: '非同期',
  dom: 'DOM',
  storage: 'ストレージ',
  net: '通信',
  console: 'console',
  state: '状態の更新',
  mutate: '書き換え',
  nondet: '乱数・時刻',
}

export const KIND_LABEL = {
  function: '関数',
  component: 'コンポーネント',
  hook: 'フック',
  method: 'メソッド',
  module: 'モジュール直下',
}

// console 出力だけの関数は「副作用あり」の形にしない (デバッグ出力で純粋な関数が四角になるのを避ける)
export const isEffectful = (fn) => fn.effects.some((e) => e !== 'console')

const MIN_NODE_RADIUS = 1.6
const MAX_NODE_RADIUS = 10
export const nodeRadius = (fn) =>
  Math.min(MAX_NODE_RADIUS, MIN_NODE_RADIUS + Math.sqrt(fn.loc) * 0.55)

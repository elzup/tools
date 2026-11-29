import type { Crop, PositionHint, Settings, Size } from './types'

const PHI = (1 + Math.sqrt(5)) / 2

/** 縦向きで 幅 a : 高さ b。r = 幅/高さ。横向きは a と b を入れ替える */
export type Ratio = {
  id: string
  a: string
  b: string
  /** b が無理数のときの近似値 (a = 1 前提) */
  approx?: string
  r: number
}

export const RATIOS: Ratio[] = [
  { id: 'phi3', a: '1', b: 'φ³', approx: '4.236', r: 1 / PHI ** 3 },
  { id: 'r1x4', a: '1', b: '4', r: 1 / 4 },
  { id: 'phi2', a: '1', b: 'φ²', approx: '2.618', r: 1 / PHI ** 2 },
  { id: 'r9x16', a: '9', b: '16', r: 9 / 16 },
  { id: 'phi', a: '1', b: 'φ', approx: '1.618', r: 1 / PHI },
  { id: 'r3x4', a: '3', b: '4', r: 3 / 4 },
  { id: 'sq', a: '1', b: '1', r: 1 },
]

export const isSquare = (r: Ratio) => r.r === 1

const pair = (x: string, y: string, isLandscape: boolean, sep: string) =>
  isLandscape ? `${y}${sep}${x}` : `${x}${sep}${y}`

export const ratioShort = (r: Ratio, isLandscape: boolean) =>
  pair(r.a, r.b, isLandscape, ':')

export const ratioLabel = (r: Ratio, isLandscape: boolean) => {
  const main = pair(r.a, r.b, isLandscape, ' : ')
  return r.approx
    ? `${main} (≈${pair('1', r.approx, isLandscape, ' : ')})`
    : main
}

export const DEFAULT_CROP: Crop = { cx: 0.5, cy: 0.5, zoom: 1, angle: 0 }
// 0.35 では繰り返し部分が本体と見分けにくかったので 0.6 に上げた
export const DIM_DEFAULT = 0.6

export const DEFAULT_SETTINGS: Settings = {
  ratioId: 'phi3',
  isLandscape: false,
  outLong: 720,
  shouldClamp: true,
  fill: 'mirror-y',
  bg: '#000000',
  dim: DIM_DEFAULT,
}

export const ZOOM_MIN = 0.2
export const ZOOM_MAX = 10
export const OUT_LONG_MIN = 16
export const OUT_LONG_MAX = 8000

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi)

export const findRatio = (id: string) =>
  RATIOS.find((x) => x.id === id) ?? RATIOS[0]

export const orient = (r: number, isLandscape: boolean) =>
  isLandscape ? 1 / r : r

/** 切り抜き枠の 幅/高さ */
export const aspectOf = (settings: Settings) =>
  orient(findRatio(settings.ratioId).r, settings.isLandscape)

/** 切り抜き枠の大きさ (元画像 px)。zoom 1 で画像に内接する最大の枠 */
export const cropSize = (img: Size, crop: Crop, ar: number) => {
  const h0 = Math.min(img.height, img.width / ar)
  return { w: (h0 * ar) / crop.zoom, h: h0 / crop.zoom }
}

/** -180 < angle <= 180 に正規化 (スライダーの範囲と合わせる) */
export const normAngle = (a: number) => {
  const m = ((a % 360) + 360) % 360
  return m > 180 ? m - 360 : m
}

/** ズームを範囲内に収め、shouldClamp なら回転後の外接矩形が画像からはみ出ないよう中心を寄せる */
export const fitCrop = (img: Size, crop: Crop, settings: Settings): Crop => {
  const next = {
    ...crop,
    zoom: clamp(crop.zoom, ZOOM_MIN, ZOOM_MAX),
    angle: normAngle(crop.angle),
  }
  if (!settings.shouldClamp) return next
  const { w, h } = cropSize(img, next, aspectOf(settings))
  const t = (next.angle * Math.PI) / 180
  const bw = Math.abs(w * Math.cos(t)) + Math.abs(h * Math.sin(t))
  const bh = Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t))
  const fitAxis = (c: number, box: number, size: number) =>
    box >= size ? 0.5 : clamp(c * size, box / 2, size - box / 2) / size
  return {
    ...next,
    cx: fitAxis(next.cx, bw, img.width),
    cy: fitAxis(next.cy, bh, img.height),
  }
}

export type Point = [number, number]

/** 回転済み切り抜き枠の 4 隅 (元画像 px)。左上から時計回り */
export const corners = (img: Size, crop: Crop, ar: number): Point[] => {
  const { w, h } = cropSize(img, crop, ar)
  const t = (crop.angle * Math.PI) / 180
  const [c, s] = [Math.cos(t), Math.sin(t)]
  const x0 = crop.cx * img.width
  const y0 = crop.cy * img.height
  const signs: Point[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  return signs.map(([sx, sy]) => {
    const [dx, dy] = [(sx * w) / 2, (sy * h) / 2]
    return [x0 + dx * c - dy * s, y0 + dx * s + dy * c]
  })
}

/** 長辺 long px で書き出すときの出力サイズ */
export const outSize = (long: number, ar: number) =>
  ar < 1
    ? { w: Math.max(1, Math.round(long * ar)), h: long }
    : { w: long, h: Math.max(1, Math.round(long / ar)) }

/** ファイル名にキーを含むヒントを順に重ねる (後勝ち) */
export const hintFor = (name: string, hints: PositionHint[]) =>
  hints.reduce<Partial<Crop>>(
    (acc, h) =>
      name.includes(h.key)
        ? { ...acc, cx: h.cx, ...(h.cy === undefined ? {} : { cy: h.cy }) }
        : acc,
    {}
  )

/** `キー<TAB>cx[<TAB>cy]` の行を読む。数値でない行は捨てる */
export const parseTsv = (text: string): PositionHint[] =>
  text
    .trim()
    .split('\n')
    .map((l) => l.replace(/\r$/, '').split('\t'))
    .filter((c) => c.length >= 2 && Number.isFinite(Number(c[1])))
    .map((c) => {
      const cy = Number(c[2])
      return {
        key: c[0],
        cx: Number(c[1]),
        ...(c.length >= 3 && Number.isFinite(cy) ? { cy } : {}),
      }
    })

export const outName = (name: string, settings: Settings) =>
  `${name.replace(/\.[^.]+$/, '')}_${settings.ratioId}${settings.isLandscape ? 'L' : ''}.png`

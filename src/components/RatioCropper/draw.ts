import { aspectOf, corners, cropSize, outSize, type Point } from './geometry'
import type { FillMode, Item, Settings } from './types'

const ACCENT = '#7aa2f7'
const HANDLE_STROKE = '#0d1117'
const OUTSIDE_SHADE = 'rgba(0,0,0,0.62)'
// エディタ背景に薄く敷く繰り返しの不透明度。本体と区別できる程度に薄くする
const EDITOR_FILL_ALPHA = 0.45
// 余白を残して回転した枠がはみ出しても見えるようにする
const EDITOR_FIT = 0.9

// 角の四角 = 拡縮。回転は辺の外に棒で出した丸 (縦長は下辺、横長・正方形は右辺)。
// 細長い枠だと角同士が近く、角に回転を置くとつまみにくいため
export const HANDLE_PX = 7
const ROTATE_STEM_PX = 28

// 鏡像タイルは反転コピーを並べた 1 枚を作り、それを pattern で敷き詰める (継ぎ目が連続する)
const tileCache = new WeakMap<
  HTMLImageElement,
  Partial<Record<FillMode, HTMLCanvasElement>>
>()

const buildTile = (img: HTMLImageElement, mode: FillMode) => {
  const isMirror = mode.startsWith('mirror')
  const isYOnly = mode.endsWith('-y')
  const tile = document.createElement('canvas')
  tile.width = img.width * (isMirror && !isYOnly ? 2 : 1)
  tile.height = img.height * (isMirror ? 2 : 1)
  const t = tile.getContext('2d')
  if (!t) throw new Error('2D context を取得できません')
  const put = (fx: boolean, fy: boolean) => {
    t.save()
    t.translate(fx ? img.width * 2 : 0, fy ? img.height * 2 : 0)
    t.scale(fx ? -1 : 1, fy ? -1 : 1)
    t.drawImage(img, 0, 0)
    t.restore()
  }
  put(false, false)
  if (isMirror) put(false, true)
  if (isMirror && !isYOnly) {
    put(true, false)
    put(true, true)
  }
  return tile
}

const fillPattern = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  mode: FillMode
) => {
  const byMode = tileCache.get(img) ?? {}
  const tile = byMode[mode] ?? buildTile(img, mode)
  tileCache.set(img, { ...byMode, [mode]: tile })
  return ctx.createPattern(tile, mode.endsWith('-y') ? 'repeat-y' : 'repeat')
}

const isTiled = (fill: FillMode) => fill !== 'transparent' && fill !== 'color'

/** ctx は画像座標系に変換済みであること。(x0,y0) 中心・半径 r の範囲を塗る */
const paintImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  settings: Settings,
  x0: number,
  y0: number,
  r: number
) => {
  const { fill, bg, dim } = settings
  if (fill === 'color' || fill.endsWith('-y')) {
    ctx.fillStyle = bg
    ctx.fillRect(x0 - r, y0 - r, r * 2, r * 2)
  }
  if (!isTiled(fill)) {
    ctx.drawImage(img, 0, 0)
    return
  }
  const pattern = fillPattern(ctx, img, fill)
  if (pattern) ctx.fillStyle = pattern
  if (fill.endsWith('-y')) ctx.fillRect(0, y0 - r, img.width, r * 2)
  else ctx.fillRect(x0 - r, y0 - r, r * 2, r * 2)
  // 埋めた部分全体を暗くしてから元画像を上に戻すと、繰り返し部分だけが暗転する
  if (dim > 0) {
    ctx.fillStyle = `rgba(0,0,0,${dim})`
    ctx.fillRect(x0 - r, y0 - r, r * 2, r * 2)
    ctx.drawImage(img, 0, 0)
  }
}

/** 切り抜き結果を長辺 long px で canvas に描く */
export const drawCrop = (
  canvas: HTMLCanvasElement,
  item: Item,
  settings: Settings,
  long: number
) => {
  const ar = aspectOf(settings)
  const { w: ow, h: oh } = outSize(long, ar)
  canvas.width = ow
  canvas.height = oh
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, ow, oh)
  const { img, crop } = item
  const { w, h } = cropSize(img, crop, ar)
  const k = ow / w
  ctx.save()
  ctx.translate(ow / 2, oh / 2)
  ctx.scale(k, k)
  ctx.rotate((-crop.angle * Math.PI) / 180)
  ctx.translate(-crop.cx * img.width, -crop.cy * img.height)
  ctx.imageSmoothingQuality = 'high'
  paintImage(
    ctx,
    img,
    settings,
    crop.cx * img.width,
    crop.cy * img.height,
    w + h
  )
  ctx.restore()
}

/** エディタ上の表示変換と、当たり判定に使う枠・ハンドル位置 (canvas device px) */
export type EditorView = {
  s: number
  ox: number
  oy: number
  dpr: number
  pts: Point[]
  center: Point
  rotAt: Point
}

const rotateHandle = (pts: Point[], center: Point, ar: number, dpr: number) => {
  const [a, b] = ar < 1 ? [pts[2], pts[3]] : [pts[1], pts[2]]
  const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const len = Math.hypot(mid[0] - center[0], mid[1] - center[1]) || 1
  const stem = ROTATE_STEM_PX * dpr
  const at: Point = [
    mid[0] + ((mid[0] - center[0]) / len) * stem,
    mid[1] + ((mid[1] - center[1]) / len) * stem,
  ]
  return { mid, at }
}

const tracePolygon = (ctx: CanvasRenderingContext2D, pts: Point[]) => {
  for (const [i, [x, y]] of pts.entries()) {
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

const drawHandles = (
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  rot: { mid: Point; at: Point },
  dpr: number
) => {
  const r = HANDLE_PX * dpr
  ctx.lineWidth = 1.5 * dpr
  ctx.strokeStyle = HANDLE_STROKE
  for (const [x, y] of pts) {
    ctx.beginPath()
    ctx.rect(x - r, y - r, r * 2, r * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(...rot.mid)
  ctx.lineTo(...rot.at)
  ctx.strokeStyle = ACCENT
  ctx.lineWidth = 2 * dpr
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(...rot.at, r * 1.3, 0, Math.PI * 2)
  ctx.fillStyle = ACCENT
  ctx.fill()
  ctx.lineWidth = 1.5 * dpr
  ctx.strokeStyle = HANDLE_STROKE
  ctx.stroke()
}

/** 元画像全体 + 切り抜き枠 + ハンドルを描き、当たり判定用の view を返す */
export const drawEditor = (
  canvas: HTMLCanvasElement,
  item: Item | undefined,
  settings: Settings
): EditorView | null => {
  const dpr = window.devicePixelRatio || 1
  const cw = canvas.clientWidth * dpr
  const ch = canvas.clientHeight * dpr
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, cw, ch)
  if (!item) return null
  const { img, crop } = item
  const ar = aspectOf(settings)
  const s = Math.min(cw / img.width, ch / img.height) * EDITOR_FIT
  const ox = (cw - img.width * s) / 2
  const oy = (ch - img.height * s) / 2
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(s, s)
  // 繰り返しモードでは画面全体に敷いて、はみ出し部分の埋まり方を見せる
  if (isTiled(settings.fill)) {
    ctx.globalAlpha = EDITOR_FILL_ALPHA
    paintImage(
      ctx,
      img,
      settings,
      img.width / 2,
      img.height / 2,
      Math.max(cw, ch) / s
    )
    ctx.globalAlpha = 1
  }
  ctx.drawImage(img, 0, 0)
  ctx.restore()

  const pts = corners(img, crop, ar).map(
    ([x, y]): Point => [ox + x * s, oy + y * s]
  )
  ctx.beginPath()
  ctx.rect(0, 0, cw, ch)
  tracePolygon(ctx, pts)
  ctx.fillStyle = OUTSIDE_SHADE
  ctx.fill('evenodd')
  ctx.beginPath()
  tracePolygon(ctx, pts)
  ctx.strokeStyle = ACCENT
  ctx.lineWidth = 2 * dpr
  ctx.stroke()

  const center: Point = [
    ox + crop.cx * img.width * s,
    oy + crop.cy * img.height * s,
  ]
  const rot = rotateHandle(pts, center, ar, dpr)
  drawHandles(ctx, pts, rot, dpr)
  return { s, ox, oy, dpr, pts, center, rotAt: rot.at }
}

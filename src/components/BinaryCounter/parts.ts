import * as THREE from 'three'
import { PANEL_HEIGHT, PANEL_WIDTH } from './dimensions'

// 板の木目と焼き付けた数字のテクスチャ

const FACE_HEIGHT_PX = 384
const FACE_WIDTH_PX = Math.round((FACE_HEIGHT_PX * PANEL_WIDTH) / PANEL_HEIGHT)
const GRAIN_LINES = 24

/** 木目を毎回同じにするための決定的な乱数 */
const seededRandom = (seed: number) => {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const drawWood = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
) => {
  const random = seededRandom(seed)
  context.fillStyle = '#d7a462'
  context.fillRect(0, 0, width, height)
  Array.from({ length: GRAIN_LINES }).forEach(() => {
    const x = random() * width
    const sway = 2 + random() * 5
    const wave = 0.01 + random() * 0.02
    context.strokeStyle = `rgba(120, 70, 25, ${0.06 + random() * 0.14})`
    context.lineWidth = 0.6 + random() * 2.2
    context.beginPath()
    Array.from({ length: height / 8 + 1 }).forEach((_, step) => {
      const y = step * 8
      const px = x + Math.sin(y * wave + seed) * sway
      if (step === 0) context.moveTo(px, y)
      else context.lineTo(px, y)
    })
    context.stroke()
  })
}

const toTexture = (canvas: HTMLCanvasElement) => {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('2D canvas を作れません')
  return { canvas, context }
}

/**
 * 焼きごての 1 筆書き。フォントの輪郭をなぞると 0 が二重の輪になるので線で描く。
 * 写真の 0 は少し傾いた縦長の楕円、1 は短いはね付きの縦棒
 */
const drawBurntDigit = (context: CanvasRenderingContext2D, digit: 0 | 1) => {
  const cx = FACE_WIDTH_PX / 2
  const cy = FACE_HEIGHT_PX / 2
  context.lineWidth = FACE_WIDTH_PX * 0.08
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = 'rgba(52, 26, 8, 0.92)'
  context.shadowColor = 'rgba(80, 35, 8, 0.7)'
  context.shadowBlur = 6
  context.beginPath()
  if (digit === 0) {
    context.ellipse(
      cx,
      cy,
      FACE_WIDTH_PX * 0.22,
      FACE_HEIGHT_PX * 0.25,
      0.1,
      0,
      Math.PI * 2
    )
  } else {
    context.moveTo(cx - FACE_WIDTH_PX * 0.14, cy - FACE_HEIGHT_PX * 0.15)
    context.lineTo(cx + FACE_WIDTH_PX * 0.03, cy - FACE_HEIGHT_PX * 0.25)
    context.lineTo(cx + FACE_WIDTH_PX * 0.03, cy + FACE_HEIGHT_PX * 0.25)
  }
  context.stroke()
}

/** 焼き付けた数字の面。裏面 (-z) は貼る向きが上下逆なので 180° 回して描く */
export const createDigitTexture = (
  digit: 0 | 1,
  isUpsideDown: boolean,
  seed: number
) => {
  const { canvas, context } = createCanvas(FACE_WIDTH_PX, FACE_HEIGHT_PX)
  drawWood(context, FACE_WIDTH_PX, FACE_HEIGHT_PX, seed)
  context.save()
  if (isUpsideDown) {
    context.translate(FACE_WIDTH_PX / 2, FACE_HEIGHT_PX / 2)
    context.rotate(Math.PI)
    context.translate(-FACE_WIDTH_PX / 2, -FACE_HEIGHT_PX / 2)
  }
  drawBurntDigit(context, digit)
  context.restore()
  return toTexture(canvas)
}

export const createEndGrainTexture = (seed: number) => {
  const { canvas, context } = createCanvas(FACE_HEIGHT_PX, FACE_HEIGHT_PX)
  drawWood(context, FACE_HEIGHT_PX, FACE_HEIGHT_PX, seed)
  context.fillStyle = 'rgba(110, 60, 20, 0.18)'
  context.fillRect(0, 0, FACE_HEIGHT_PX, FACE_HEIGHT_PX)
  return toTexture(canvas)
}

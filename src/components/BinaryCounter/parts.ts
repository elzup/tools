import * as THREE from 'three'
import {
  BLOCK_GEAR_TEETH,
  BLOCK_PITCH_RADIUS,
  CARRY_SECTORS,
  FULL_TURN,
  MESH_PSI,
  PINION_PITCH_RADIUS,
  PINION_TEETH,
  mod,
} from './mechanism'

// --- 寸法 (ブロックの断面 1 × 1 を基準) ---

export const BLOCK_SIZE = 1
/** 横幅。写真のブロックは高さの 2/3 ほど */
export const BLOCK_WIDTH = 0.66
/** ブロック間の隙間。欠け歯車と全周歯車の 2 層 + すき間 0.04 */
export const GEAR_LAYER = 0.08
export const BLOCK_GAP = GEAR_LAYER * 2 + 0.04
export const BLOCK_PITCH_X = BLOCK_WIDTH + BLOCK_GAP

const GEAR_MODULE = (2 * BLOCK_PITCH_RADIUS) / BLOCK_GEAR_TEETH
const ADDENDUM = GEAR_MODULE * 0.7
const DEDENDUM = GEAR_MODULE

export const blockX = (index: number, bits: number) =>
  ((bits - 1) / 2 - index) * BLOCK_PITCH_X

// --- 歯車 ---

const DEG = Math.PI / 180
const ARC_STEP_DEG = 6

/** ψ (度) と半径から押し出し前の 2D 座標へ。メッシュを y 軸まわり +90° 回すと ψ の向きに一致する */
const toShape = (psi: number, radius: number) =>
  new THREE.Vector2(-radius * Math.sin(psi * DEG), radius * Math.cos(psi * DEG))

const arcPoints = (radius: number, from: number, to: number) => {
  const count = Math.max(1, Math.ceil((to - from) / ARC_STEP_DEG))
  return Array.from({ length: count }, (_, index) =>
    toShape(from + ((to - from) * index) / count, radius)
  )
}

type GearSpec = {
  teeth: number
  pitchRadius: number
  /** 歯の中心の ψ */
  phase: number
  hasTooth: (centerPsi: number) => boolean
}

const gearShape = ({ teeth, pitchRadius, phase, hasTooth }: GearSpec) => {
  const pitch = FULL_TURN / teeth
  const tipHalf = pitch * 0.17
  const rootHalf = pitch * 0.3
  const tip = pitchRadius + ADDENDUM
  const root = pitchRadius - DEDENDUM
  const points = Array.from({ length: teeth }).flatMap((_, index) => {
    const center = phase + index * pitch
    const start = center - pitch / 2
    if (!hasTooth(center)) return arcPoints(root, start, start + pitch)
    return [
      ...arcPoints(root, start, center - rootHalf),
      toShape(center - rootHalf, root),
      toShape(center - tipHalf, tip),
      toShape(center + tipHalf, tip),
      ...arcPoints(root, center + rootHalf, start + pitch),
    ]
  })
  return new THREE.Shape(points)
}

const extrude = (shape: THREE.Shape, depth: number) =>
  new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 2,
  })

const isInCarrySector = (psi: number) =>
  CARRY_SECTORS.some(({ from, to }) => {
    const local = mod(psi, FULL_TURN)
    return local > from && local < to
  })

/** 静止時、ピニオン方向 (MESH_PSI) に歯の谷が来る位相 */
const BLOCK_GEAR_PHASE = MESH_PSI + FULL_TURN / BLOCK_GEAR_TEETH / 2

export const createSectorGearGeometry = () =>
  extrude(
    gearShape({
      teeth: BLOCK_GEAR_TEETH,
      pitchRadius: BLOCK_PITCH_RADIUS,
      phase: BLOCK_GEAR_PHASE,
      hasTooth: isInCarrySector,
    }),
    GEAR_LAYER
  )

export const createFullGearGeometry = () =>
  extrude(
    gearShape({
      teeth: BLOCK_GEAR_TEETH,
      pitchRadius: BLOCK_PITCH_RADIUS,
      phase: BLOCK_GEAR_PHASE,
      hasTooth: () => true,
    }),
    GEAR_LAYER
  )

/** 静止時、歯の 1 本がブロック軸 (MESH_PSI の反対向き) を向く */
const PINION_PHASE = MESH_PSI + FULL_TURN / 2

export const PINION_LENGTH = BLOCK_GAP - 0.02

export const createPinionGeometry = () =>
  extrude(
    gearShape({
      teeth: PINION_TEETH,
      pitchRadius: PINION_PITCH_RADIUS,
      phase: PINION_PHASE,
      hasTooth: () => true,
    }),
    PINION_LENGTH
  )

// --- 木の面 ---

const FACE_HEIGHT_PX = 256
const FACE_WIDTH_PX = Math.round((FACE_HEIGHT_PX * BLOCK_WIDTH) / BLOCK_SIZE)
const GRAIN_LINES = 36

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

/** 焼きごてで描いたような数字の面。裏面 (-z) は貼る向きが上下逆なので 180° 回して描く */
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
  context.font = 'bold 200px Georgia, "Times New Roman", serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.shadowColor = 'rgba(80, 35, 8, 0.7)'
  context.shadowBlur = 5
  context.strokeStyle = 'rgba(52, 26, 8, 0.92)'
  context.lineWidth = 9
  context.strokeText(String(digit), FACE_WIDTH_PX / 2, FACE_HEIGHT_PX / 2 + 10)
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

export type Crop = {
  cx: number
  cy: number
  zoom: number
  angle: number
}

export type FillMode =
  | 'mirror-y'
  | 'repeat-y'
  | 'mirror'
  | 'repeat'
  | 'transparent'
  | 'color'

export type Settings = {
  ratioId: string
  isLandscape: boolean
  outLong: number
  shouldClamp: boolean
  fill: FillMode
  bg: string
  dim: number
}

export type Size = { width: number; height: number }

export type Item = {
  name: string
  img: HTMLImageElement
  crop: Crop
}

export type PositionHint = { key: string; cx: number; cy?: number }

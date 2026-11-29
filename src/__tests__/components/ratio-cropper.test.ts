import {
  aspectOf,
  corners,
  cropSize,
  DEFAULT_CROP,
  DEFAULT_SETTINGS,
  findRatio,
  fitCrop,
  hintFor,
  normAngle,
  outName,
  outSize,
  parseTsv,
  ratioLabel,
  ratioShort,
} from '../../components/RatioCropper/geometry'

const img = { width: 1000, height: 500 }
const square = { ...DEFAULT_SETTINGS, ratioId: 'sq' }

describe('ratio-cropper geometry', () => {
  it('横向きは比率の逆数になる', () => {
    const portrait = aspectOf({ ...DEFAULT_SETTINGS, ratioId: 'r9x16' })
    const landscape = aspectOf({
      ...DEFAULT_SETTINGS,
      ratioId: 'r9x16',
      isLandscape: true,
    })
    expect(portrait).toBeCloseTo(9 / 16)
    expect(landscape).toBeCloseTo(16 / 9)
  })

  it('zoom 1 の枠は画像に内接する最大の大きさ', () => {
    expect(cropSize(img, DEFAULT_CROP, 1)).toEqual({ w: 500, h: 500 })
    expect(cropSize(img, { ...DEFAULT_CROP, zoom: 2 }, 1)).toEqual({
      w: 250,
      h: 250,
    })
  })

  it('normAngle は -180 < a <= 180 に収める', () => {
    expect(normAngle(190)).toBe(-170)
    expect(normAngle(-180)).toBe(180)
    expect(normAngle(360)).toBe(0)
  })

  it('shouldClamp なら枠が画像の内側に寄る', () => {
    const fitted = fitCrop(img, { ...DEFAULT_CROP, cx: 0 }, square)
    expect(fitted.cx).toBeCloseTo(0.25)
    const free = fitCrop(
      img,
      { ...DEFAULT_CROP, cx: 0 },
      { ...square, shouldClamp: false }
    )
    expect(free.cx).toBe(0)
  })

  it('fitCrop はズームを範囲内に収める', () => {
    expect(fitCrop(img, { ...DEFAULT_CROP, zoom: 100 }, square).zoom).toBe(10)
    expect(fitCrop(img, { ...DEFAULT_CROP, zoom: 0 }, square).zoom).toBe(0.2)
  })

  it('corners は 90° 回転で縦横が入れ替わる', () => {
    const ar = 0.5
    const pts = corners(img, { ...DEFAULT_CROP, angle: 90 }, ar)
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const { w, h } = cropSize(img, DEFAULT_CROP, ar)
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(h)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(w)
  })

  it('outSize は長辺を long にする', () => {
    expect(outSize(720, 0.5)).toEqual({ w: 360, h: 720 })
    expect(outSize(720, 2)).toEqual({ w: 720, h: 360 })
  })
})

describe('ratio-cropper io helpers', () => {
  it('parseTsv は cy 省略と不正行を扱える', () => {
    expect(parseTsv('a\t0.3\nb\t0.4\t0.6\r\nbad\tx\n')).toEqual([
      { key: 'a', cx: 0.3 },
      { key: 'b', cx: 0.4, cy: 0.6 },
    ])
  })

  it('hintFor はファイル名に含まれるキーを後勝ちで重ねる', () => {
    const hints = [
      { key: 'cat', cx: 0.1, cy: 0.2 },
      { key: 'cat_01', cx: 0.9 },
    ]
    expect(hintFor('cat_01.png', hints)).toEqual({ cx: 0.9, cy: 0.2 })
    expect(hintFor('dog.png', hints)).toEqual({})
  })

  it('outName は比率 id と向きを付ける', () => {
    expect(outName('a.b.jpg', DEFAULT_SETTINGS)).toBe('a.b_phi3.png')
    expect(outName('x.png', { ...DEFAULT_SETTINGS, isLandscape: true })).toBe(
      'x_phi3L.png'
    )
  })

  it('横向きのラベルは左右が入れ替わる', () => {
    const phi = findRatio('phi')
    expect(ratioLabel(phi, false)).toBe('1 : φ (≈1 : 1.618)')
    expect(ratioLabel(phi, true)).toBe('φ : 1 (≈1.618 : 1)')
    expect(ratioShort(findRatio('r9x16'), true)).toBe('16:9')
  })
})

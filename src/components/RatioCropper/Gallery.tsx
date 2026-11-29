import { Button, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { useEffect, useState } from 'react'
import styled from 'styled-components'
import CropCanvas from './CropCanvas'
import { aspectOf, cropSize } from './geometry'
import { GALLERY_STORAGE_KEY } from './io'
import type { Item, Settings } from './types'

type Scale = 'fit' | 'native'
type Layout = 'row' | 'column' | 'grid'

type Props = {
  items: Item[]
  settings: Settings
  onPick: (index: number) => void
  onClose: () => void
}

const PAD = 16
const TOP = 56 // 上部の切り替えバーの分
const GAP = 8

// 並べ方は比率で決める: 縦長は横一列、横長は縦一列、正方形はグリッド
const layoutFor = (ar: number): Layout =>
  ar < 1 ? 'row' : ar > 1 ? 'column' : 'grid'

const areaOf = () => ({
  W: window.innerWidth - PAD * 2,
  H: window.innerHeight - TOP - PAD,
})

/** 列数を総当たりし、1 枚あたりが最も大きくなる配置を選ぶ */
const gridLayout = (n: number, ar: number) => {
  const { W, H } = areaOf()
  return Array.from({ length: n }, (_, i) => i + 1).reduce(
    (best, cols) => {
      const rows = Math.ceil(n / cols)
      const tileW = (W - GAP * (cols - 1)) / cols
      const tileH = (H - GAP * (rows - 1)) / rows
      const h = Math.min(tileH, tileW / ar)
      return h > best.h ? { cols, h } : best
    },
    { cols: 1, h: 0 }
  )
}

const loadScale = (): Scale => {
  try {
    const raw = localStorage.getItem(GALLERY_STORAGE_KEY)
    return raw !== null && JSON.parse(raw).scale === 'native' ? 'native' : 'fit'
  } catch (err) {
    console.warn('一覧プレビュー設定を読めない', err)
    return 'fit'
  }
}

const Gallery = ({ items, settings, onPick, onClose }: Props) => {
  const [scale, setScale] = useState<Scale>(loadScale)
  const [, setTick] = useState(0)

  useEffect(() => {
    const onResize = () => setTick((t) => t + 1)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const changeScale = (v: Scale) => {
    setScale(v)
    try {
      localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify({ scale: v }))
    } catch (err) {
      console.warn('一覧プレビュー設定を保存できない', err)
    }
  }

  const ar = aspectOf(settings)
  const layout = layoutFor(ar)
  const grid = gridLayout(items.length, ar)
  const dpr = window.devicePixelRatio || 1
  const { W, H } = areaOf()

  /** 1 枚あたりの表示高さ (CSS px) */
  const tileHeight = (item: Item) => {
    // 等倍: 切り抜き範囲の元画像 px をそのまま device px に対応させる
    if (scale === 'native') return cropSize(item.img, item.crop, ar).h / dpr
    if (layout === 'grid') return grid.h
    return Math.min(H, W / ar) // 1 枚が画面に丸ごと収まる大きさ
  }

  return (
    <Overlay>
      <Bar>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={scale}
          onChange={(_, v: Scale | null) => v && changeScale(v)}
          sx={{ bgcolor: 'background.paper' }}
        >
          <ToggleButton value="fit">画面に合わせる</ToggleButton>
          <ToggleButton value="native" title="元画像 1px = 画面 1px。ボケない">
            等倍
          </ToggleButton>
        </ToggleButtonGroup>
        <Button variant="contained" size="small" onClick={onClose}>
          閉じる (Esc)
        </Button>
      </Bar>
      <Tiles
        $layout={layout}
        style={
          layout === 'grid'
            ? { gridTemplateColumns: `repeat(${grid.cols}, auto)` }
            : undefined
        }
      >
        {items.map((it, i) => {
          const h = tileHeight(it)
          return (
            <button
              key={it.name}
              type="button"
              title={it.name}
              onClick={() => onPick(i)}
            >
              <CropCanvas
                item={it}
                settings={settings}
                long={Math.round(Math.max(h, h * ar) * dpr)}
                style={{ height: h, width: h * ar }}
              />
            </button>
          )
        })}
      </Tiles>
    </Overlay>
  )
}

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1300;
  background: rgba(8, 10, 13, 0.97);
  overflow: auto;
  padding: ${TOP}px ${PAD}px ${PAD}px;
`

const Bar = styled.div`
  position: fixed;
  top: 10px;
  left: ${PAD}px;
  right: ${PAD}px;
  display: flex;
  justify-content: space-between;
  z-index: 1;
`

const Tiles = styled.div<{ $layout: Layout }>`
  min-height: 100%;
  gap: ${GAP}px;
  ${(p) =>
    p.$layout === 'grid'
      ? 'display: grid; justify-content: center; align-content: center;'
      : `display: flex; flex-direction: ${p.$layout}; align-items: center; justify-content: safe center;`}
  button {
    flex: none;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    border-radius: 3px;
  }
  button:hover,
  button:focus-visible {
    outline: 2px solid #7aa2f7;
    outline-offset: 2px;
  }
  canvas {
    display: block;
  }
`

export default Gallery

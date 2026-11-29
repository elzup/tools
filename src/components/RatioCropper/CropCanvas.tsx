import { type CSSProperties, useEffect, useRef } from 'react'
import { drawCrop } from './draw'
import type { Item, Settings } from './types'

type Props = {
  item: Item
  settings: Settings
  /** 描画解像度 (長辺 device px)。表示サイズ × dpr を渡さないとボケる */
  long: number
  className?: string
  style?: CSSProperties
}

/** 1 枚の切り抜き結果を描く canvas。サムネ・出力プレビュー・一覧で共用 */
const CropCanvas = ({ item, settings, long, className, style }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) drawCrop(ref.current, item, settings, long)
  }, [item, settings, long])
  return <canvas ref={ref} className={className} style={style} />
}

export default CropCanvas

import { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import { type EditorView, drawEditor, HANDLE_PX } from './draw'
import type { Point } from './geometry'
import type { Crop, Item, Settings } from './types'

export type CropPatch = Partial<Crop> | ((crop: Crop) => Partial<Crop>)

type Props = {
  item: Item | undefined
  settings: Settings
  onCrop: (patch: CropPatch) => void
}

type DragMode = 'move' | 'rotate' | 'scale'
type Drag = {
  mode: DragMode
  x: number
  y: number
  a0: number
  d0: number
  crop0: Crop
}

// ハンドル見た目より少し広く当たり判定をとる
const HIT_SLOP = 1.8
const CURSORS: Record<DragMode, string> = {
  move: 'grab',
  rotate: 'crosshair',
  scale: 'nwse-resize',
}
// ホイール 1 単位あたりのズーム指数。トラックパッドでも速すぎない値を実測で選んだ
const WHEEL_ZOOM_K = 0.0015
const WHEEL_ROTATE_DEG = 2
const WHEEL_ROTATE_FINE_DEG = 0.5
const ROTATE_SNAP_DEG = 15

const angleOf = (view: EditorView, [x, y]: Point) =>
  Math.atan2(y - view.center[1], x - view.center[0])
const distOf = (view: EditorView, [x, y]: Point) =>
  Math.hypot(x - view.center[0], y - view.center[1])

const hitMode = (view: EditorView | null, p: Point): DragMode => {
  if (!view) return 'move'
  const r = HANDLE_PX * view.dpr * HIT_SLOP
  const near = ([x, y]: Point) => Math.hypot(p[0] - x, p[1] - y) <= r
  // 回転ハンドルを先に判定 (枠の外にあり、角と重なっても回転を優先)
  if (near(view.rotAt)) return 'rotate'
  return view.pts.some(near) ? 'scale' : 'move'
}

const halfStep = (v: number) => Math.round(v * 2) / 2

const Editor = ({ item, settings, onCrop }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [sizeTick, setSizeTick] = useState(0)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ro = new ResizeObserver(() => setSizeTick((t) => t + 1))
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (ref.current) viewRef.current = drawEditor(ref.current, item, settings)
  }, [item, settings, sizeTick])

  // wheel は passive: false で登録しないと preventDefault できず、ページごとスクロールする
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !item) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      // macOS はマウスで Shift+ホイールすると deltaX 側に値が来る
      const delta = e.deltaY || e.deltaX
      if (e.shiftKey) {
        const step = e.altKey ? WHEEL_ROTATE_FINE_DEG : WHEEL_ROTATE_DEG
        onCrop((c) => ({ angle: halfStep(c.angle + Math.sign(delta) * step) }))
        return
      }
      onCrop((c) => ({ zoom: c.zoom * Math.exp(-delta * WHEEL_ZOOM_K) }))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [item, onCrop])

  const toCanvas = (e: React.PointerEvent): Point => {
    const dpr = viewRef.current?.dpr ?? 1
    return [e.nativeEvent.offsetX * dpr, e.nativeEvent.offsetY * dpr]
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current
    if (!item || !view) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toCanvas(e)
    dragRef.current = {
      mode: hitMode(view, p),
      x: e.clientX,
      y: e.clientY,
      a0: angleOf(view, p),
      d0: distOf(view, p),
      crop0: item.crop,
    }
    setIsDragging(true)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current
    const drag = dragRef.current
    if (!drag || !view || !item) {
      e.currentTarget.style.cursor = item
        ? CURSORS[hitMode(view, toCanvas(e))]
        : ''
      return
    }
    const p = toCanvas(e)
    if (drag.mode === 'rotate') {
      const raw =
        drag.crop0.angle + ((angleOf(view, p) - drag.a0) * 180) / Math.PI
      // Shift で 15° 刻みにスナップ、通常は 0.5° 刻み
      const angle = e.shiftKey
        ? Math.round(raw / ROTATE_SNAP_DEG) * ROTATE_SNAP_DEG
        : halfStep(raw)
      onCrop({ angle })
      return
    }
    if (drag.mode === 'scale') {
      // 中心からの距離が伸びた分だけ枠を大きく (= ズームを引く)
      const d = Math.max(distOf(view, p), 1)
      onCrop({ zoom: (drag.crop0.zoom * drag.d0) / d })
      return
    }
    const k = view.dpr / view.s
    const dx = ((e.clientX - drag.x) * k) / item.img.width
    const dy = ((e.clientY - drag.y) * k) / item.img.height
    dragRef.current = { ...drag, x: e.clientX, y: e.clientY }
    onCrop((c) => ({ cx: c.cx + dx, cy: c.cy + dy }))
  }

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null
    setIsDragging(false)
    e.currentTarget.style.cursor = ''
  }

  return (
    <Canvas
      ref={ref}
      $isDragging={isDragging}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  )
}

const Canvas = styled.canvas<{ $isDragging: boolean }>`
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  cursor: ${(p) => (p.$isDragging ? 'grabbing' : 'grab')};
`

export default Editor

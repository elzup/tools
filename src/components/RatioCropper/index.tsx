import { Box } from '@mui/material'
import { useEffect, useState } from 'react'
import styled from 'styled-components'
import CropCanvas from './CropCanvas'
import Editor from './Editor'
import Gallery from './Gallery'
import { aspectOf, outSize } from './geometry'
import { download, saveAll, saveOne } from './io'
import SidePanel, { type SideActions } from './SidePanel'
import { useRatioCropper } from './useRatioCropper'

// サムネを表示サイズ × dpr で描く (小さく描いて CSS で引き伸ばすとボケるため)
const STRIP_THUMB_H = 200
const LIST_THUMB_LONG = 156
const MOVE_STEP = 0.003
const MOVE_STEP_LARGE = 0.02
const ZOOM_STEP = 1.05

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t instanceof HTMLInputElement ||
    t instanceof HTMLSelectElement ||
    t instanceof HTMLTextAreaElement ||
    t.closest('[role="slider"]') !== null)

const RatioCropper = () => {
  const s = useRatioCropper()
  const { settings, items, current, item, updateCrop, select, setStatus } = s
  const [isGalleryOpen, setGalleryOpen] = useState(false)
  // 縦長比率は一覧をエディタ下の横スクロール帯にする (サムネを大きくしてプレビューを兼ねる)
  const isStrip = aspectOf(settings) < 1
  const thumbLong = isStrip ? STRIP_THUMB_H : LIST_THUMB_LONG
  const thumb = outSize(thumbLong, aspectOf(settings))
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1

  const fail = (msg: string) => (err: unknown) => {
    console.error(msg, err)
    setStatus(msg)
  }

  const actions: SideActions = {
    onFiles: (files) =>
      s.handleFiles(files).catch(fail('読み込みに失敗しました')),
    onReset: s.reset,
    onApplyAll: s.applyAll,
    onSaveOne: () =>
      item && saveOne(item, settings).catch(fail('保存に失敗しました')),
    onSaveAll: () =>
      saveAll(items, settings)
        .then((n) => n !== null && setStatus(`${n} 枚を書き出しました`))
        .catch(fail('書き出しに失敗しました')),
    onSaveJson: () =>
      download(
        new Blob([s.cropsJson()], { type: 'application/json' }),
        'crops.json'
      ),
    onClearStore: s.clearSaved,
    onOpenGallery: () => setGalleryOpen(true),
  }

  useEffect(() => {
    const onDragOver = (e: DragEvent) => e.preventDefault()
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      if (e.dataTransfer?.files) actions.onFiles(e.dataTransfer.files)
    }
    document.addEventListener('dragover', onDragOver)
    document.addEventListener('drop', onDrop)
    return () => {
      document.removeEventListener('dragover', onDragOver)
      document.removeEventListener('drop', onDrop)
    }
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGalleryOpen(false)
        return
      }
      // ⌘R (再読み込み) 等のブラウザ操作を奪わない。修飾キー付きは一切処理しない
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      if ((e.key === 'p' || e.key === 'P') && items.length > 0) {
        e.preventDefault()
        setGalleryOpen((v) => !v)
        return
      }
      if (isGalleryOpen || !item) return
      const step = e.shiftKey ? MOVE_STEP_LARGE : MOVE_STEP
      const actionsByKey: Record<string, () => void> = {
        ArrowLeft: () => updateCrop((c) => ({ cx: c.cx - step })),
        ArrowRight: () => updateCrop((c) => ({ cx: c.cx + step })),
        ArrowUp: () => updateCrop((c) => ({ cy: c.cy - step })),
        ArrowDown: () => updateCrop((c) => ({ cy: c.cy + step })),
        '[': () => updateCrop((c) => ({ angle: c.angle - 1 })),
        ']': () => updateCrop((c) => ({ angle: c.angle + 1 })),
        '{': () => updateCrop((c) => ({ angle: c.angle - 15 })),
        '}': () => updateCrop((c) => ({ angle: c.angle + 15 })),
        '-': () => updateCrop((c) => ({ zoom: c.zoom / ZOOM_STEP })),
        '=': () => updateCrop((c) => ({ zoom: c.zoom * ZOOM_STEP })),
        j: () => select(current + 1),
        k: () => select(current - 1),
        r: actions.onReset,
        s: actions.onSaveOne,
      }
      const act = actionsByKey[e.key]
      if (!act) return
      e.preventDefault()
      act()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <Wrap $isStrip={isStrip}>
      <List $isStrip={isStrip}>
        {items.map((it, i) => (
          <Thumb
            key={it.name}
            type="button"
            title={it.name}
            aria-pressed={i === current}
            onClick={() => select(i)}
            ref={(el) => {
              if (el && i === current)
                el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }}
          >
            <CropCanvas
              item={it}
              settings={settings}
              long={Math.round(thumbLong * dpr)}
              style={{ width: thumb.w, height: thumb.h }}
            />
          </Thumb>
        ))}
      </List>
      <Stage>
        <Editor item={item} settings={settings} onCrop={updateCrop} />
        {items.length === 0 && (
          <DropHint>
            画像をここにドロップ (複数可)
            <br />
            位置の .tsv / 設定の .json もドロップで読み込み
          </DropHint>
        )}
      </Stage>
      <Box
        component="aside"
        sx={{
          gridArea: 'side',
          p: 1.5,
          overflowY: 'auto',
          minHeight: 0,
          borderLeft: { md: 1 },
          borderColor: { md: 'divider' },
          bgcolor: 'background.paper',
        }}
      >
        <SidePanel
          settings={settings}
          onSettings={s.updateSettings}
          item={item}
          onCrop={updateCrop}
          actions={actions}
          status={s.status}
        />
      </Box>
      {isGalleryOpen && items.length > 0 && (
        <Gallery
          items={items}
          settings={settings}
          onPick={(i) => {
            setGalleryOpen(false)
            select(i)
          }}
          onClose={() => setGalleryOpen(false)}
        />
      )}
    </Wrap>
  )
}

// ヘッダー (compact 48px) を除いた画面高に収める
const HEADER_PX = 48

const Wrap = styled.div<{ $isStrip: boolean }>`
  display: grid;
  height: calc(100vh - ${HEADER_PX}px);
  grid-template-columns: ${(p) => (p.$isStrip ? '1fr 300px' : '180px 1fr 300px')};
  grid-template-rows: minmax(0, 1fr) ${(p) => (p.$isStrip ? 'auto' : '')};
  grid-template-areas: ${(p) =>
    p.$isStrip ? `'stage side' 'list side'` : `'list stage side'`};
  @media (max-width: 899px) {
    height: auto;
    grid-template-columns: 1fr;
    grid-template-rows: 60vh auto auto;
    grid-template-areas: 'stage' 'list' 'side';
  }
`

const List = styled.div<{ $isStrip: boolean }>`
  grid-area: list;
  min-height: 0;
  display: flex;
  gap: 6px;
  padding: 8px;
  background: #14171c;
  ${(p) =>
    p.$isStrip
      ? 'flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden;'
      : 'flex-wrap: wrap; align-content: flex-start; overflow-y: auto;'}
  @media (max-width: 899px) {
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
  }
  canvas {
    display: block;
    background: #000;
  }
`

const Thumb = styled.button`
  flex: none;
  padding: 3px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  cursor: pointer;
  &:hover {
    background: #252a33;
  }
  &[aria-pressed='true'] {
    border-color: #7aa2f7;
    background: #1d2128;
  }
  &:focus-visible {
    outline: 2px solid #7aa2f7;
    outline-offset: 1px;
  }
`

const Stage = styled.section`
  grid-area: stage;
  position: relative;
  min-height: 0;
  background: #0b0d10;
`

const DropHint = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  text-align: center;
  color: #9aa3af;
  pointer-events: none;
`

export default RatioCropper

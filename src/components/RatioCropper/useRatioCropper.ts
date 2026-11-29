import { useCallback, useEffect, useRef, useState } from 'react'
import type { CropPatch } from './Editor'
import {
  DEFAULT_CROP,
  DEFAULT_SETTINGS,
  fitCrop,
  hintFor,
  parseTsv,
} from './geometry'
import { clearStore, loadImage, loadStore, type Store, saveStore } from './io'
import type { Crop, Item, PositionHint, Settings } from './types'

type JsonData = { settings?: Partial<Settings>; crops?: Record<string, Crop> }

const refit = (items: Item[], settings: Settings) =>
  items.map((it) => ({ ...it, crop: fitCrop(it.img, it.crop, settings) }))

const cropsOf = (items: Item[]) =>
  Object.fromEntries(items.map((it) => [it.name, it.crop]))

/** 画像一覧・選択中・共通設定と、それを変える操作をまとめて持つ */
export const useRatioCropper = () => {
  const storeRef = useRef<Store>(loadStore())
  const [settings, setSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    ...storeRef.current.settings,
  }))
  const [items, setItems] = useState<Item[]>([])
  const [current, setCurrent] = useState(-1)
  const [status, setStatus] = useState('')
  const hintsRef = useRef<PositionHint[]>([])
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  // 画像名ごとの位置は読み込んでいない画像の分も残す (次回同名を読んだら復元する)
  useEffect(() => {
    storeRef.current = {
      settings,
      crops: { ...storeRef.current.crops, ...cropsOf(items) },
    }
    saveStore(storeRef.current)
  }, [items, settings])

  const item = items[current] as Item | undefined

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...patch }
    setSettings(next)
    setItems((prev) => refit(prev, next))
    setStatus('')
  }, [])

  const updateCrop = useCallback(
    (patch: CropPatch) => {
      setItems((prev) =>
        prev.map((it, i) => {
          if (i !== current) return it
          const p = typeof patch === 'function' ? patch(it.crop) : patch
          return {
            ...it,
            crop: fitCrop(it.img, { ...it.crop, ...p }, settingsRef.current),
          }
        })
      )
    },
    [current]
  )

  const select = useCallback(
    (i: number) => {
      if (items.length === 0) return
      setCurrent((i + items.length) % items.length)
    },
    [items.length]
  )

  const applyJson = (data: JsonData) => {
    const next = { ...settingsRef.current, ...data.settings }
    storeRef.current = {
      ...storeRef.current,
      crops: { ...storeRef.current.crops, ...data.crops },
    }
    setSettings(next)
    setItems((prev) =>
      refit(
        prev.map((it) => ({ ...it, crop: data.crops?.[it.name] ?? it.crop })),
        next
      )
    )
  }

  const readTsv = async (files: File[]) => {
    for (const f of files) {
      hintsRef.current = [...hintsRef.current, ...parseTsv(await f.text())]
    }
    if (files.length === 0) return
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        crop: fitCrop(
          it.img,
          { ...it.crop, ...hintFor(it.name, hintsRef.current) },
          settingsRef.current
        ),
      }))
    )
  }

  const readJson = async (files: File[]) => {
    for (const f of files) {
      try {
        applyJson(JSON.parse(await f.text()) as JsonData)
      } catch (err) {
        console.error(err)
        setStatus(`JSON を読めませんでした: ${f.name}`)
      }
    }
  }

  const readImages = async (files: File[]) => {
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name))
    const results = await Promise.allSettled(sorted.map(loadImage))
    const failed = results.filter((r) => r.status === 'rejected')
    for (const r of failed) console.error(r.reason)
    if (failed.length > 0)
      setStatus(`${failed.length} 枚の画像を読めませんでした`)
    const loaded = results.flatMap((r, i): Item[] => {
      if (r.status === 'rejected') return []
      const name = sorted[i].name
      const base = storeRef.current.crops[name] ?? {
        ...DEFAULT_CROP,
        ...hintFor(name, hintsRef.current),
      }
      return [
        {
          name,
          img: r.value,
          crop: fitCrop(r.value, base, settingsRef.current),
        },
      ]
    })
    if (loaded.length === 0) return
    const names = new Set(loaded.map((it) => it.name))
    setItems((prev) => [...prev.filter((it) => !names.has(it.name)), ...loaded])
    setCurrent((c) => (c < 0 ? 0 : c))
  }

  const handleFiles = async (fileList: FileList) => {
    const files = Array.from(fileList)
    await readTsv(files.filter((f) => f.name.endsWith('.tsv')))
    await readJson(files.filter((f) => f.name.endsWith('.json')))
    await readImages(files.filter((f) => f.type.startsWith('image/')))
  }

  const reset = () => {
    if (item)
      updateCrop({ ...DEFAULT_CROP, ...hintFor(item.name, hintsRef.current) })
  }

  const applyAll = () => {
    if (!item) return
    const { zoom, angle } = item.crop
    setItems((prev) =>
      refit(
        prev.map((it) => ({ ...it, crop: { ...it.crop, zoom, angle } })),
        settingsRef.current
      )
    )
  }

  const clearSaved = () => {
    clearStore()
    storeRef.current = { crops: {} }
    setStatus('保存位置を消去しました (表示中の位置はそのまま)')
  }

  return {
    settings,
    items,
    current,
    item,
    status,
    setStatus,
    updateSettings,
    updateCrop,
    select,
    handleFiles,
    reset,
    applyAll,
    clearSaved,
    cropsJson: () =>
      JSON.stringify({ settings, crops: cropsOf(items) }, null, 2),
  }
}

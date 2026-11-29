import { drawCrop } from './draw'
import { DIM_DEFAULT, outName } from './geometry'
import type { Crop, Item, Settings } from './types'

const STORAGE_KEY = 'ratio-cropper:v1'
export const GALLERY_STORAGE_KEY = `${STORAGE_KEY}:gallery`
// prototype の旧初期値。この値のまま保存されている暗転は触っていないとみなして新初期値に上げる
const DIM_OLD_DEFAULT = 0.35
// Chrome は同一タスク内で連続した download を間引くので、1 枚ずつ間を空ける
const DOWNLOAD_GAP_MS = 250
// a.click() 直後に revoke するとダウンロードが始まる前に URL が消えることがある
const REVOKE_DELAY_MS = 1000

export type Store = {
  settings?: Partial<Settings>
  crops: Record<string, Crop>
}

export const loadStore = (): Store => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return { crops: {} }
    const parsed = JSON.parse(raw) as Store
    const dim = parsed.settings?.dim
    if (dim !== DIM_OLD_DEFAULT) return { ...parsed, crops: parsed.crops ?? {} }
    return { ...parsed, settings: { ...parsed.settings, dim: DIM_DEFAULT } }
  } catch (err) {
    // 壊れた値やプライベートモードでも作業は続けられるので、保存位置なしで始める
    console.warn('localStorage を読めないので保存位置なしで開始', err)
    return { crops: {} }
  }
}

export const saveStore = (store: Store) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch (err) {
    // 容量超過等。書き出し自体には影響しないので警告のみ
    console.warn('localStorage に保存できない', err)
  }
}

export const clearStore = () => {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (err) {
    console.warn('localStorage を消去できない', err)
  }
}

export const loadImage = async (file: File) => {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.src = url
  try {
    await img.decode()
    return img
  } catch (err) {
    console.error(err)
    throw new Error(`画像を読めませんでした: ${file.name}`)
  }
}

const toBlob = (item: Item, settings: Settings) => {
  const canvas = document.createElement('canvas')
  drawCrop(canvas, item, settings, settings.outLong)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG 生成に失敗'))),
      'image/png'
    )
  )
}

export const download = (blob: Blob, name: string) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), REVOKE_DELAY_MS)
}

export const saveOne = async (item: Item, settings: Settings) =>
  download(await toBlob(item, settings), outName(item.name, settings))

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type DirHandle = {
  getFileHandle: (
    name: string,
    opts: { create: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (b: Blob) => Promise<void>
      close: () => Promise<void>
    }>
  }>
}
type DirPicker = (opts: { mode: 'readwrite' }) => Promise<DirHandle>

/** 書き出した枚数を返す。フォルダ選択をキャンセルしたら null */
export const saveAll = async (items: Item[], settings: Settings) => {
  const picker = (window as unknown as { showDirectoryPicker?: DirPicker })
    .showDirectoryPicker
  if (!picker) {
    for (const it of items) {
      await saveOne(it, settings)
      await sleep(DOWNLOAD_GAP_MS)
    }
    return items.length
  }
  let dir: DirHandle
  try {
    dir = await picker({ mode: 'readwrite' })
  } catch {
    // ユーザーのキャンセルは AbortError で来る。失敗ではないので何もしない
    return null
  }
  for (const it of items) {
    const fh = await dir.getFileHandle(outName(it.name, settings), {
      create: true,
    })
    const w = await fh.createWritable()
    await w.write(await toBlob(it, settings))
    await w.close()
  }
  return items.length
}

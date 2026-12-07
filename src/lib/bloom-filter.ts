// ブルームフィルター: ビット配列 + k 個のハッシュで「ある/ない」を確率的に判定するデータ構造。
// 「ない」は常に正しいが、「ある」は一定確率で偽陽性 (登録していないのに「ある」と出る) がある。

export type BloomFilter = {
  /** ビット列の実体 (32bit チャンクの配列) */
  words: Uint32Array
  /** ビット数 m */
  size: number
  /** ハッシュ関数の数 k */
  hashCount: number
  /** add を呼んだ回数 (重複登録も含む) */
  itemCount: number
}

const FNV_PRIME = 0x01000193
const FNV_OFFSET = 0x811c9dc5
// ゴールデン比の定数。seed として混ぜて 2 本目のハッシュを作る
const HASH_SEED_2 = 0x9e3779b9

// FNV-1a 32bit。seed を初期値に混ぜて独立なハッシュ列を得る
const fnv1a32 = (bytes: Uint8Array, seed: number): number => {
  let hash = (FNV_OFFSET ^ seed) >>> 0
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, FNV_PRIME) >>> 0
  }
  return hash >>> 0
}

const encoder = new TextEncoder()

// ダブルハッシュ法: h(i) = (h1 + i * h2) mod m で k 個の位置を作る。
// k 個の独立なハッシュ関数を用意する代わりに 2 本のハッシュから生成する定番の手法
export const positions = (
  word: string,
  size: number,
  hashCount: number
): number[] => {
  const bytes = encoder.encode(word)
  const h1 = fnv1a32(bytes, 0)
  // h2 が 0 だと全ハッシュが同じ位置に潰れるので最下位ビットを立てて 0 を避ける。
  // | 演算で int32 (負数でありうる) に化けるため >>> 0 で uint32 に戻す
  const h2 = (fnv1a32(bytes, HASH_SEED_2) | 1) >>> 0
  return Array.from({ length: hashCount }, (_, i) => (h1 + i * h2) % size)
}

// 期待要素数 n と目標偽陽性率 p から理論上最適な m (ビット数) と k (ハッシュ数) を求める
export const optimalParams = (
  expectedItems: number,
  falsePositiveRate: number
): { size: number; hashCount: number } => {
  const n = Math.max(1, Math.floor(expectedItems))
  const p = Math.min(0.999, Math.max(0.000001, falsePositiveRate))
  const size = Math.max(
    8,
    Math.ceil((-n * Math.log(p)) / (Math.LN2 * Math.LN2))
  )
  const hashCount = Math.max(1, Math.round((size / n) * Math.LN2))
  return { size, hashCount }
}

export const createFilter = (size: number, hashCount: number): BloomFilter => ({
  words: new Uint32Array(Math.ceil(size / 32)),
  size,
  hashCount,
  itemCount: 0,
})

export const getBit = (filter: BloomFilter, pos: number): number =>
  (filter.words[pos >>> 5] >>> (pos & 31)) & 1

// フィルタを直接更新する (Uint32Array の複製を毎回作ると重いため)。
// React の state には入れず、単語リストから buildFilter で導出して使うこと
export const add = (filter: BloomFilter, word: string): void => {
  for (const pos of positions(word, filter.size, filter.hashCount)) {
    filter.words[pos >>> 5] |= 1 << (pos & 31)
  }
  filter.itemCount += 1
}

export const has = (filter: BloomFilter, word: string): boolean =>
  positions(word, filter.size, filter.hashCount).every(
    (pos) => getBit(filter, pos) === 1
  )

export const buildFilter = (
  items: readonly string[],
  size: number,
  hashCount: number
): BloomFilter => {
  const filter = createFilter(size, hashCount)
  for (const item of items) {
    add(filter, item)
  }
  return filter
}

export const countSetBits = (filter: BloomFilter): number => {
  let count = 0
  for (let pos = 0; pos < filter.size; pos += 1) {
    count += getBit(filter, pos)
  }
  return count
}

// 実測の充填率から推定する偽陽性率: (立っているビットの割合)^k
export const estimatedFalsePositiveRate = (
  filter: BloomFilter,
  setBits: number
): number => (setBits / filter.size) ** filter.hashCount

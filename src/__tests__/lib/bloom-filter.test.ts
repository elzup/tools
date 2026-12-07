import { describe, expect, it } from 'vitest'
import {
  add,
  buildFilter,
  countSetBits,
  createFilter,
  estimatedFalsePositiveRate,
  has,
  optimalParams,
  positions,
} from '../../lib/bloom-filter'

const WORDS = ['apple', 'banana', 'cherry', 'りんご', 'バナナ']

describe('optimalParams', () => {
  it('要素数と偽陽性率からビット数とハッシュ数を計算する', () => {
    const { size, hashCount } = optimalParams(100, 0.05)
    // 理論値: m ≈ 623 bit, k ≈ 4
    expect(size).toBeGreaterThan(500)
    expect(size).toBeLessThan(800)
    expect(hashCount).toBeGreaterThanOrEqual(3)
    expect(hashCount).toBeLessThanOrEqual(5)
  })

  it('偽陽性率を下げるほどビット数が増える', () => {
    const loose = optimalParams(100, 0.1)
    const strict = optimalParams(100, 0.01)
    expect(strict.size).toBeGreaterThan(loose.size)
  })
})

describe('positions', () => {
  it('同じ単語なら常に同じ位置列を返す (決定的)', () => {
    expect(positions('apple', 623, 4)).toEqual(positions('apple', 623, 4))
  })

  it('k 個の位置を 0..m-1 の範囲で返す', () => {
    const result = positions('banana', 100, 7)
    expect(result).toHaveLength(7)
    for (const pos of result) {
      expect(pos).toBeGreaterThanOrEqual(0)
      expect(pos).toBeLessThan(100)
    }
  })
})

describe('buildFilter / has', () => {
  it('登録した単語は必ず「ある」と判定される (偽陰性なし)', () => {
    const filter = buildFilter(WORDS, 512, 4)
    for (const word of WORDS) {
      expect(has(filter, word)).toBe(true)
    }
  })

  it('日本語の単語も UTF-8 バイト列として扱える', () => {
    const filter = buildFilter(['すもも', 'もも'], 128, 3)
    expect(has(filter, 'すもも')).toBe(true)
    expect(has(filter, 'もも')).toBe(true)
    expect(has(filter, 'ももも')).toBe(false)
  })

  it('十分に大きなフィルターでは未登録の単語は「ない」と判定される', () => {
    const { size, hashCount } = optimalParams(100, 0.01)
    const filter = buildFilter(WORDS, size, hashCount)
    expect(has(filter, 'grape')).toBe(false)
    expect(has(filter, 'melon')).toBe(false)
    expect(has(filter, 'りんご')).toBe(true)
  })

  it('空のフィルターでは何を調べても「ない」', () => {
    const filter = createFilter(64, 3)
    expect(has(filter, 'apple')).toBe(false)
    expect(countSetBits(filter)).toBe(0)
  })
})

describe('countSetBits / estimatedFalsePositiveRate', () => {
  it('登録するとビットが立ち、推定偽陽性率が 0 から増える', () => {
    const filter = createFilter(256, 4)
    expect(estimatedFalsePositiveRate(filter, countSetBits(filter))).toBe(0)

    add(filter, 'apple')
    const setBits = countSetBits(filter)
    expect(setBits).toBeGreaterThan(0)
    expect(estimatedFalsePositiveRate(filter, setBits)).toBeGreaterThan(0)
  })

  it('重複するビットは 1 回しか数えない', () => {
    const filter = createFilter(64, 1)
    add(filter, 'apple')
    add(filter, 'apple')
    expect(countSetBits(filter)).toBe(1)
  })
})

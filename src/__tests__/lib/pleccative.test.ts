import { describe, expect, it } from 'vitest'
import {
  evaluateTable,
  suggestName,
  summarizeMetrics,
} from '../../lib/pleccative/evaluate'
import {
  EMPTY_GRIDS,
  applyEdit,
  renderMarkdown,
} from '../../lib/pleccative/grid'
import { PRESETS } from '../../lib/pleccative/presets'
import {
  DEFAULT_SPACE_FILTER,
  SPACE_4POW7_SIZE,
  decode4Pow7,
  encode4Pow7,
  getSpace4Pow7Overview,
  scan4Pow7,
} from '../../lib/pleccative/space4pow7'
import {
  formatShareListText,
  parseSavedTables,
  serializeSavedTables,
  upsertSavedTable,
} from '../../lib/pleccative/storage'
import type { SavedTable } from '../../lib/pleccative/types'

const preset = (id: string) => {
  const p = PRESETS.find((q) => q.id === id)
  if (!p) throw new Error(`preset ${id} が無い`)
  return p
}

describe('evaluateTable: 群と準群の判定', () => {
  it('V4 は可換・結合的・全元対合のクライン四元群', () => {
    const m = evaluateTable(preset('v4').grid, 4)
    expect(m.isCommutative).toBe(true)
    expect(m.isAssociative).toBe(true)
    expect(m.assocViolations).toBe(0)
    expect(m.definedTriples).toBe(64)
    expect(m.identity).toBe('+')
    expect(m.groupKind).toBe('V4')
    expect(m.isQuasigroup).toBe(true)
    expect(m.isPowerAssociative).toBe(true)
    expect(m.inverses).toEqual({ '+': '+', '-': '-', '|': '|', '~': '~' })
  })

  it('C4 は | と ~ が互いに逆元の4階巡回群で冪結合的', () => {
    const m = evaluateTable(preset('c4').grid, 4)
    expect(m.groupKind).toBe('C4')
    expect(m.identity).toBe('+')
    expect(m.inverses['|']).toBe('~')
    expect(m.inverses['~']).toBe('|')
    expect(m.inverses['-']).toBe('-')
    expect(m.idempotents).toEqual(['+'])
    expect(m.isPowerAssociative).toBe(true)
  })

  it('C3 は3階巡回群で位数3の元を持つ', () => {
    const m = evaluateTable(preset('c3').grid, 3)
    expect(m.groupKind).toBe('C3')
    expect(m.definedTriples).toBe(27)
    expect(m.identity).toBe('+')
  })

  it('パターン8は単位元を持たない非結合な可換準群 (ラテン方格)', () => {
    const m = evaluateTable(preset('quasigroup-swap').grid, 4)
    expect(m.isCommutative).toBe(true)
    expect(m.isQuasigroup).toBe(true)
    expect(m.isAssociative).toBe(false)
    expect(m.assocViolations).toBe(32)
    expect(m.identity).toBeNull()
    expect(m.isPowerAssociative).toBe(false)
    expect(suggestName(m)).toContain('可換準群')
  })

  it('循環型は固定12マスを保つため非結合 (24/64違反) だが冪結合的', () => {
    const m = evaluateTable(preset('cycle').grid, 4)
    expect(m.isCommutative).toBe(true)
    expect(m.assocViolations).toBe(24)
    expect(m.isQuasigroup).toBe(false)
    // ~^奇数 = ~, ~^偶数 = | と1元の累乗は一貫している
    expect(m.isPowerAssociative).toBe(true)
  })

  it('未定義セルがある表は冪結合性を null とし、定義域内で結合性を判定する', () => {
    const m = evaluateTable(preset('s3-uncompletable').grid, 3)
    expect(m.undefinedCount).toBe(2)
    expect(m.isAssociative).toBe(true)
    expect(m.definedTriples).toBe(15)
    expect(m.isPowerAssociative).toBeNull()
    expect(m.groupKind).toBeNull()
    expect(summarizeMetrics(m)).toContain('定義域内で結合的')
  })

  it('非可換にすると可換性の反例を報告する', () => {
    const asym = applyEdit(EMPTY_GRIDS[3], 0, 2, '+', false)
    const m = evaluateTable(asym, 3)
    expect(m.isCommutative).toBe(false)
    expect(m.firstCommCounterexample).not.toBeNull()
  })
})

describe('4^7 = 16,384 パターンの全数評価', () => {
  it('encode / decode が往復する', () => {
    for (const code of [0, 1, 42, 1214, 1259, 4542, 4587, 16383]) {
      expect(encode4Pow7(decode4Pow7(code))).toBe(code)
    }
  })

  it('実数の掛け算を崩した表や非対称な表は encode しない', () => {
    const brokenReal = decode4Pow7(0).map((r) => [...r])
    brokenReal[0][1] = '+'
    expect(encode4Pow7(brokenReal)).toBeNull()
    const asym = applyEdit(EMPTY_GRIDS[4], 0, 2, '|', false)
    expect(encode4Pow7(asym)).toBeNull()
  })

  it('全数スキャンの件数が理論値と一致する', () => {
    const o = getSpace4Pow7Overview()
    expect(o.total).toBe(SPACE_4POW7_SIZE)
    expect(o.associative).toBe(45)
    expect(o.monoid).toBe(22)
    expect(o.group).toBe(2)
    expect(o.v4).toBe(1)
    expect(o.c4).toBe(1)
    expect(o.powerAssociative).toBe(3607)
    expect(o.quasigroup).toBe(4)
    expect(o.nonAssocQuasigroup).toBe(2)
    expect(o.hasIdentity).toBe(1152)
    expect(o.maxViolations).toBe(42)
    expect(o.violationHistogram.reduce((s, h) => s + h.count, 0)).toBe(16384)
    expect(o.violationHistogram.every((h) => h.violations % 2 === 0)).toBe(true)
  })

  it('結合的な表はすべて冪結合的である (結合性 ⇒ 冪結合性)', () => {
    for (let code = 0; code < SPACE_4POW7_SIZE; code++) {
      const m = evaluateTable(decode4Pow7(code), 4)
      if (m.isAssociative) expect(m.isPowerAssociative).toBe(true)
    }
  })

  it('フィルタで結合的・群・準群を動的に絞り込める', () => {
    const groups = scan4Pow7({
      ...DEFAULT_SPACE_FILTER,
      kind: 'group',
    })
    expect(groups.matchedCount).toBe(2)

    const quasigroups = scan4Pow7({
      ...DEFAULT_SPACE_FILTER,
      maxViolations: 64,
      requireQuasigroup: true,
    })
    expect(quasigroups.matchedCount).toBe(4)

    const almostAssoc = scan4Pow7({
      ...DEFAULT_SPACE_FILTER,
      maxViolations: 2,
    })
    expect(almostAssoc.matchedCount).toBe(85) // 0違反45 + 2違反40
  })

  it('固定12マス (+*|=+, +*~=-, -*|=+, -*~=-) を保つ64通りに結合的な表は無い', () => {
    let fixedCount = 0
    let fixedAssoc = 0
    for (let code = 0; code < SPACE_4POW7_SIZE; code++) {
      const g = decode4Pow7(code)
      if (
        g[0][2] !== '+' ||
        g[0][3] !== '-' ||
        g[1][2] !== '+' ||
        g[1][3] !== '-'
      ) {
        continue
      }
      fixedCount += 1
      if (evaluateTable(g, 4).isAssociative) fixedAssoc += 1
    }
    expect(fixedCount).toBe(64)
    expect(fixedAssoc).toBe(0)
  })
})

describe('保存テーブルの入出力', () => {
  const base: SavedTable = {
    id: 'a',
    name: 'テスト',
    size: 4,
    grid: preset('v4').grid,
    symmetric: true,
    unlockFixed: false,
    savedAt: '2026-12-11T00:00:00.000Z',
    note: 'メモ',
  }

  it('同じ表は重複させず、既存の分析メモを引き継ぐ', () => {
    const updated = upsertSavedTable([base], { ...base, id: 'b', name: '改名' })
    expect(updated).toHaveLength(1)
    expect(updated[0].id).toBe('b')
    expect(updated[0].note).toBe('メモ')
  })

  it('JSON の往復と不正データの除外', () => {
    const json = serializeSavedTables([base])
    expect(parseSavedTables(json)).toEqual([base])
    expect(parseSavedTables('invalid')).toEqual([])
    const invalid3 = { ...base, size: 3 }
    expect(parseSavedTables(JSON.stringify([invalid3]))).toEqual([])
  })

  it('Markdown 表は | をエスケープする', () => {
    const md = renderMarkdown(preset('v4').grid, 4)
    for (const line of md.split('\n')) {
      expect(line.replace(/\\\|/g, '').split('|')).toHaveLength(7)
    }
  })

  it('共有テキストは3×3を先頭にまとめ、| をエスケープする', () => {
    const text = formatShareListText([
      {
        name: 'V4',
        size: 4,
        grid: preset('v4').grid,
        summary: '群',
      },
      {
        name: '零元モノイド',
        size: 3,
        grid: preset('s3-zero-monoid').grid,
        summary: 'モノイド',
      },
    ])
    expect(text.indexOf('■ 3×3')).toBeLessThan(text.indexOf('■ 4×4'))
    for (const line of text.split('\n').filter((l) => l.startsWith('|'))) {
      expect(line.replace(/\\\|/g, '').split('|').length).toBeGreaterThan(4)
    }
  })
})

describe('追加した代表パターンの機械評価', () => {
  it('4×4 の零元モノイド (#16110) は結合的で単位元 + と吸収元 ~ を持つ', () => {
    const m = evaluateTable(preset('zero-monoid').grid, 4)
    expect(m.isCommutative).toBe(true)
    expect(m.isAssociative).toBe(true)
    expect(m.identity).toBe('+')
    expect(m.absorbing).toEqual(['~'])
    expect(m.isQuasigroup).toBe(false)
    expect(m.groupKind).toBeNull()
  })

  it('3×3 の零元モノイドは結合的で吸収元 | を持つ', () => {
    const m = evaluateTable(preset('s3-zero-monoid').grid, 3)
    expect(m.isCommutative).toBe(true)
    expect(m.isAssociative).toBe(true)
    expect(m.identity).toBe('+')
    expect(m.absorbing).toEqual(['|'])
    expect(m.isPowerAssociative).toBe(true)
  })
})

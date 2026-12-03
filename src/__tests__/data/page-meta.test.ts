import { describe, expect, it } from 'vitest'
import { routings, secretRoutings } from '../../data/menu'
import { buildSitemap, PAGE_META, SITE_ORIGIN } from '../../data/pageMeta'
import { matchesQuery, normalize, popularTags } from '../../data/pageSearch'
import { ANOZON_SITES, SITE_ID } from '../../data/sites'

const publicPaths = routings.flatMap((g) => g.routings.map((r) => r.path))
const secretPaths = secretRoutings.flatMap((g) => g.routings.map((r) => r.path))
const allRoutings = [...routings, ...secretRoutings].flatMap((g) => g.routings)

// 半角 1・全角 2 で数えた幅。スマホのメニュー 2 列で 1 行に収まる上限
const MAX_LABEL_WIDTH = 18
const MAX_DESCRIPTION_LENGTH = 100
const labelWidth = (s: string) =>
  [...s].reduce((w, ch) => w + (ch.charCodeAt(0) > 0xff ? 2 : 1), 0)

describe('PAGE_META と menu の対応', () => {
  it('menu の全ページに説明とタグがある', () => {
    const missing = [...publicPaths, ...secretPaths].filter(
      (p) => PAGE_META[p] === undefined
    )
    expect(missing).toEqual([])
  })

  it('menu に無い path の説明が残っていない', () => {
    const extra = Object.keys(PAGE_META).filter(
      (p) => ![...publicPaths, ...secretPaths].includes(p)
    )
    expect(extra).toEqual([])
  })

  it('Secret Tools だけが isHidden', () => {
    const hidden = Object.entries(PAGE_META)
      .filter(([, m]) => m.isHidden)
      .map(([p]) => p)
    expect(hidden.sort()).toEqual([...secretPaths].sort())
  })

  it('説明は空でなく長すぎず、タグが 1 つ以上ある', () => {
    for (const [path, meta] of Object.entries(PAGE_META)) {
      expect(meta.description.length, path).toBeGreaterThan(0)
      expect(meta.description.length, path).toBeLessThanOrEqual(
        MAX_DESCRIPTION_LENGTH
      )
      expect(meta.tags.length, path).toBeGreaterThan(0)
    }
  })

  it('メニューのラベルはスマホ 2 列でも折り返さない長さ', () => {
    const long = allRoutings
      .filter((r) => labelWidth(r.label) > MAX_LABEL_WIDTH)
      .map((r) => r.label)
    expect(long).toEqual([])
  })

  it('SITE_ORIGIN は sites.ts の tools と同じ', () => {
    expect(ANOZON_SITES.find((s) => s.id === SITE_ID)?.href).toBe(SITE_ORIGIN)
  })
})

describe('キーワード絞り込み', () => {
  const find = (path: string) => {
    const r = allRoutings.find((x) => x.path === path)
    if (!r) throw new Error(`${path} が menu に無い`)
    return r
  }

  it('ひらがな・全角・大文字の違いを吸収する', () => {
    expect(normalize('さいころ ＷＡＳＭ')).toBe('サイコロ wasm')
  })

  it('ラベルに無い語でもタグや説明で引ける', () => {
    expect(matchesQuery(find('/nontransitive-dice'), 'さいころ')).toBe(true)
    expect(matchesQuery(find('/nontransitive-dice'), 'じゃんけん')).toBe(true)
    expect(matchesQuery(find('/wasm-calc-bench'), 'webassembly')).toBe(true)
  })

  it('空白区切りは全語を含むものだけ (AND)', () => {
    expect(matchesQuery(find('/pi-lab'), '確率 円周率')).toBe(true)
    expect(matchesQuery(find('/pi-lab'), '確率 ネットワーク')).toBe(false)
  })

  it('空の query は全件に一致する', () => {
    expect(allRoutings.every((r) => matchesQuery(r, '  '))).toBe(true)
  })

  it('よく使われるタグが多い順に出る', () => {
    const tags = popularTags(publicPaths, 5)
    expect(tags).toHaveLength(5)
    expect(tags).toContain('シミュレーション')
  })
})

describe('sitemap', () => {
  it('Secret Tools を除いた全ページを載せる', () => {
    const xml = buildSitemap()
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/</loc>`)
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/nontransitive-dice</loc>`)
    expect(xml).not.toContain('/stamina-calc')
    expect(xml.match(/<url>/g)).toHaveLength(publicPaths.length)
  })
})

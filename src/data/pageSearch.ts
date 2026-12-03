import { PAGE_META } from './pageMeta'

type Searchable = { label: string; path: string }

const HIRAGANA = /[ぁ-ゖ]/g
// ひらがなとカタカナのコード差。「さいころ」で「サイコロ」を引けるように揃える
const KANA_OFFSET = 0x60

/** 全角半角・大小文字・ひらがなカタカナの違いを吸収する */
export const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(HIRAGANA, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) + KANA_OFFSET)
    )

const haystack = (r: Searchable) => {
  const meta = PAGE_META[r.path]
  return normalize(
    [r.label, r.path, meta?.description ?? '', ...(meta?.tags ?? [])].join(' ')
  )
}

/** 空白区切りの全語を含むものに一致 (AND)。空の query は全件一致 */
export const matchesQuery = (r: Searchable, query: string) => {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  const text = haystack(r)
  return terms.every((t) => text.includes(t))
}

/** よく使われているタグを多い順に。同数は先に出てきた順 */
export const popularTags = (paths: readonly string[], limit: number) => {
  const counts = paths
    .flatMap((p) => PAGE_META[p]?.tags ?? [])
    .reduce<Map<string, number>>(
      (acc, tag) => new Map(acc).set(tag, (acc.get(tag) ?? 0) + 1),
      new Map()
    )
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag]) => tag)
}

export const descriptionOf = (path: string) => PAGE_META[path]?.description

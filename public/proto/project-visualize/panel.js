// サイドパネルとツールチップの HTML。関数名などは読み込んだ JSON 由来なので必ずエスケープする
import {
  EFFECT_LABEL,
  KIND_LABEL,
  STATUS_LABEL,
  STATUS_RGB,
  rgba,
} from './style.js'

const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ]
  )

const formatDate = (unixSeconds) =>
  unixSeconds > 0
    ? new Date(unixSeconds * 1000).toISOString().slice(0, 10)
    : '—'

const UNKNOWN_RGB = [128, 128, 128]
const swatch = (rgb) =>
  `<i class="swatch" style="background:${rgba(rgb ?? UNKNOWN_RGB, 1)}"></i>`

export const metaHtml = (model) => {
  const { repo, base, head } = model.meta
  const range = base
    ? `${escapeHtml(base)}..${escapeHtml(head)}`
    : escapeHtml(head)
  return `${escapeHtml(repo)} <span class="muted">${range}</span>`
}

export const statsHtml = (model) => {
  const counts = model.fns.reduce(
    (acc, fn) => ({ ...acc, [fn.status]: (acc[fn.status] ?? 0) + 1 }),
    {}
  )
  const changed = Object.entries(counts)
    .filter(([status]) => status !== 'same')
    .map(
      ([status, n]) =>
        `${swatch(STATUS_RGB[status])}${escapeHtml(STATUS_LABEL[status] ?? status)} ${n}`
    )
    .join('　')
  return `関数 ${model.fns.length} / 辺 ${model.edges.length}<br>${changed || '差分なし'}`
}

const SOURCE_LABEL = {
  diff: '差分のあった関数',
  recent: '最近書き換えた関数',
  selected: '',
}

export const focusHtml = (model, focus) => {
  const seedText =
    focus.source === 'selected'
      ? `<b>${escapeHtml(model.fns[focus.seeds[0]].name)}</b>`
      : `${SOURCE_LABEL[focus.source]} ${focus.seeds.length} 件`
  const cut =
    focus.reached > focus.shown
      ? ` <span class="warn">(上限で ${focus.reached - focus.shown} 件を畳み込み)</span>`
      : ''
  return `起点: ${seedText}<br>表示 ${focus.shown} / 全 ${model.fns.length}${cut}`
}

export const hubHtml = (threshold, hubCount) =>
  threshold > 0 ? `被参照 ${threshold} 以上 (${hubCount} 関数)` : 'なし'

const ART_LEGEND = `
  <div class="gradient"></div>
  <div class="gradient-axis"><span>古い</span><span>生まれた時期</span><span>新しい</span></div>
  <ul>
    <li>大きさ = 行数</li>
    <li>とげの鋭さ = 分岐の多さ (循環的複雑度)</li>
    <li>光の濃さ = 呼び出しが束になって重なる密度</li>
  </ul>`

const UTILITY_LEGEND = `
  <ul>
    ${['added', 'modified', 'signature', 'moved', 'removed', 'same']
      .map(
        (status) =>
          `<li>${swatch(STATUS_RGB[status])}${STATUS_LABEL[status]}</li>`
      )
      .join('')}
    <li><i class="shape circle"></i>副作用なし　<i class="shape square"></i>副作用あり</li>
    <li><i class="shape circle"></i>export　<i class="shape circle hollow"></i>非公開</li>
    <li>${swatch([56, 189, 248])}呼び出し元　${swatch([244, 114, 182])}呼び出し先 (ホバー時)</li>
    <li>点線の輪 = ハブ (そこへの辺を省略)</li>
    <li>赤の破線 = 消えた呼び出し</li>
  </ul>`

export const legendHtml = (t) => (t < 0.5 ? ART_LEGEND : UTILITY_LEGEND)

export const tooltipHtml = (model, i) => {
  const fn = model.fns[i]
  const effects =
    fn.effects.length > 0
      ? fn.effects.map((e) => EFFECT_LABEL[e] ?? e).join('・')
      : 'なし'
  const moved = fn.from
    ? `<div class="muted">← ${escapeHtml(fn.from)}</div>`
    : ''
  const rows = [
    [
      '種類',
      `${KIND_LABEL[fn.kind] ?? fn.kind}${fn.exported ? ' (export)' : ''}${fn.recursive ? ' / 再帰' : ''}`,
    ],
    ['変更', STATUS_LABEL[fn.status] ?? fn.status],
    ['規模', `${fn.loc} 行 / 分岐 ${fn.cx} / 引数 ${fn.params}`],
    ['副作用', effects],
    ['参照', `呼ばれる ${model.fanIn[i]} / 呼ぶ ${model.fanOut[i]}`],
    ['テスト', fn.tested ? 'あり' : 'なし'],
    [
      '履歴',
      `${formatDate(fn.born)} 〜 ${formatDate(fn.modified)} (${fn.commits} コミット)`,
    ],
  ]
  const valueHtml = (key, value) =>
    (key === '変更' ? swatch(STATUS_RGB[fn.status]) : '') + escapeHtml(value)
  return `
    <div class="tip-title">${escapeHtml(fn.name)}</div>
    <div class="muted">${escapeHtml(`${fn.path}:${fn.line}`)}</div>
    ${moved}
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${valueHtml(k, v)}</dd>`).join('')}</dl>`
}

export const searchResultsHtml = (model, query) => {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return ''
  return model.fns
    .filter((fn) => fn.name.toLowerCase().includes(q))
    .slice(0, 8)
    .map(
      (fn) =>
        `<button class="result" data-index="${fn.index}">${escapeHtml(fn.name)} <span class="muted">${escapeHtml(fn.path.split('/').slice(-2).join('/'))}</span></button>`
    )
    .join('')
}

// SpanBox テキスト形式 (spanbox v1) のパーサとシリアライザ。
// 仕様の正本は docs/spanbox-format.md。ここを変えたら仕様書と FORMAT_RULES も揃える。

export const FORMAT_VERSION = 1

export type GridSize = { cols: number; rows: number }

/** 座標は 0 始まり (内部表現)。テキスト上は 1 始まり。 */
export type BlockData = {
  label: string
  x: number
  y: number
  width: number
  height: number
  color: string
}

export type BlockOverride = Omit<BlockData, 'color'> & { color?: string }

export type Breakpoint = {
  name: string
  grid: GridSize
  overrides: BlockOverride[]
}

export type SpanBoxDoc = {
  grid?: GridSize
  blocks: BlockData[]
  breakpoints: Breakpoint[]
}

export type ParseIssue = {
  /** 1 始まりの行番号 */
  line: number
  severity: 'error' | 'warning'
  message: string
}

export type ParseResult = { doc: SpanBoxDoc; issues: ParseIssue[] }

export type ParseOptions = {
  /** @grid が無いときに範囲補正に使うグリッド */
  fallbackGrid: GridSize
  gridLimits?: {
    minCols: number
    maxCols: number
    minRows: number
    maxRows: number
  }
}

const POS_RE = /^(\d+),(\d+)$/
const SIZE_RE = /^(\d+)x(\d+)$/
// 5 桁・7 桁は CSS で解釈できないので受け付けない
const COLOR_RE =
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const BP_NAME_RE = /^[A-Za-z0-9_-]+$/

/** エージェント向けプロンプトに埋め込む規則。docs/spanbox-format.md にも同文で載せる (テストで検証)。 */
export const FORMAT_RULES = [
  '1 行 1 ブロック: `ラベル  X,Y  WxH  #色` (区切りは 1 個以上の空白)',
  'X,Y は 1 始まりの左上セル、W,H は 1 以上の幅と高さ',
  '色は #RGB / #RGBA / #RRGGBB / #RRGGBBAA',
  '後に書いた行ほど手前に描画される',
  '`@grid 列x行` で基本グリッドを宣言する',
  '`@bp 名前 列x行` 以降の行はそのブレークポイントでの上書き。ラベルで基本ブロックを指し、色は省略可',
  '@bp に書かれなかったブロックは基本配置をそのグリッドに収まるよう補正して使う',
  '@bp を使うときラベルは一意にする',
  '`//` で始まる行はコメント',
] as const

type LineToken =
  | { kind: 'blank' }
  | { kind: 'header'; version: number }
  | { kind: 'grid'; grid: GridSize }
  | { kind: 'bp'; name: string; grid: GridSize }
  | { kind: 'block'; block: BlockOverride }

type Lexed = { token?: LineToken; error?: string }

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

const parseSize = (s: string | undefined): GridSize | null => {
  const m = s?.match(SIZE_RE)
  return m ? { cols: Number(m[1]), rows: Number(m[2]) } : null
}

const lexDirective = (tokens: string[]): Lexed => {
  const [head, ...rest] = tokens
  if (head === '@spanbox') {
    const version = Number(rest[0])
    if (!Number.isInteger(version))
      return { error: '@spanbox の後にバージョン番号が必要' }
    return { token: { kind: 'header', version } }
  }
  if (head === '@grid') {
    const grid = parseSize(rest[0])
    if (!grid || rest.length !== 1)
      return { error: '`@grid 列x行` の形式で書く (例: @grid 56x36)' }
    return { token: { kind: 'grid', grid } }
  }
  if (head === '@bp') {
    const [name, size] = rest
    const grid = parseSize(size)
    if (!name || !BP_NAME_RE.test(name) || !grid || rest.length !== 2) {
      return {
        error:
          '`@bp 名前 列x行` の形式で書く (例: @bp sm 16x60)。名前は英数字・-・_',
      }
    }
    return { token: { kind: 'bp', name, grid } }
  }
  return { error: `未知のディレクティブ ${head}` }
}

// ラベルは空白を含みうるので、末尾から 色 → サイズ → 座標 を確定させ、残りをラベルとする
const lexBlock = (tokens: string[]): Lexed => {
  const rest = [...tokens]
  const color = rest[rest.length - 1]?.startsWith('#') ? rest.pop() : undefined
  if (color !== undefined && !COLOR_RE.test(color)) {
    return {
      error: `色 "${color}" が不正 (#RGB / #RGBA / #RRGGBB / #RRGGBBAA)`,
    }
  }
  const sizeTok = rest.pop()
  const posTok = rest.pop()
  const size = parseSize(sizeTok)
  const pos = posTok?.match(POS_RE)
  if (!size || !pos) {
    return { error: '`ラベル  X,Y  WxH  #色` の形式になっていない' }
  }
  if (size.cols < 1 || size.rows < 1)
    return { error: `サイズ "${sizeTok}" の W,H は 1 以上` }
  const [x, y] = [Number(pos[1]), Number(pos[2])]
  if (x < 1 || y < 1) return { error: `座標 "${posTok}" は 1 始まり` }
  return {
    token: {
      kind: 'block',
      block: {
        label: rest.join(' '),
        x: x - 1,
        y: y - 1,
        width: size.cols,
        height: size.rows,
        ...(color ? { color } : {}),
      },
    },
  }
}

const lexLine = (raw: string): Lexed => {
  const line = raw.trim()
  if (line === '' || line.startsWith('//')) return { token: { kind: 'blank' } }
  const tokens = line.split(/\s+/)
  return tokens[0].startsWith('@') ? lexDirective(tokens) : lexBlock(tokens)
}

/** グリッドに収まるよう補正し、補正したかを返す */
const fitToGrid = <T extends BlockOverride>(block: T, grid: GridSize) => {
  const width = clamp(block.width, 1, grid.cols)
  const height = clamp(block.height, 1, grid.rows)
  const fitted = {
    ...block,
    width,
    height,
    x: clamp(block.x, 0, grid.cols - width),
    y: clamp(block.y, 0, grid.rows - height),
  }
  const changed =
    fitted.x !== block.x ||
    fitted.y !== block.y ||
    fitted.width !== block.width ||
    fitted.height !== block.height
  return { fitted, changed }
}

const validateGrid = (grid: GridSize, opts: ParseOptions): string | null => {
  const lim = opts.gridLimits
  if (!lim) return null
  if (grid.cols < lim.minCols || grid.cols > lim.maxCols) {
    return `列数 ${grid.cols} は ${lim.minCols}〜${lim.maxCols} の範囲外`
  }
  if (grid.rows < lim.minRows || grid.rows > lim.maxRows) {
    return `行数 ${grid.rows} は ${lim.minRows}〜${lim.maxRows} の範囲外`
  }
  return null
}

type ParseState = {
  grid?: GridSize
  blocks: BlockData[]
  breakpoints: Breakpoint[]
  issues: ParseIssue[]
}

const applyToken = (
  state: ParseState,
  token: LineToken,
  line: number,
  opts: ParseOptions
): ParseState => {
  const issue = (severity: ParseIssue['severity'], message: string) => ({
    ...state,
    issues: [...state.issues, { line, severity, message }],
  })
  const currentBp = state.breakpoints[state.breakpoints.length - 1]

  switch (token.kind) {
    case 'blank':
      return state
    case 'header':
      if (line !== 1) return issue('warning', '@spanbox は 1 行目に書く')
      return token.version === FORMAT_VERSION
        ? state
        : issue(
            'warning',
            `未対応のバージョン ${token.version} (対応: ${FORMAT_VERSION})`
          )
    case 'grid': {
      if (currentBp) return issue('error', '@grid は @bp より前に書く')
      if (state.grid || state.blocks.length > 0)
        return issue('error', '@grid はブロックより前に 1 回だけ書く')
      const bad = validateGrid(token.grid, opts)
      return bad ? issue('error', bad) : { ...state, grid: token.grid }
    }
    case 'bp': {
      if (state.breakpoints.some((bp) => bp.name === token.name)) {
        return issue('error', `@bp ${token.name} が重複している`)
      }
      const bad = validateGrid(token.grid, opts)
      if (bad) return issue('error', bad)
      return {
        ...state,
        breakpoints: [
          ...state.breakpoints,
          { name: token.name, grid: token.grid, overrides: [] },
        ],
      }
    }
    case 'block':
      return currentBp
        ? applyOverride(state, token.block, currentBp, issue)
        : applyBaseBlock(state, token.block, opts, issue)
  }
}

const applyBaseBlock = (
  state: ParseState,
  block: BlockOverride,
  opts: ParseOptions,
  issue: (s: ParseIssue['severity'], m: string) => ParseState
): ParseState => {
  if (!block.color) return issue('error', '基本ブロックには色が必要')
  const grid = state.grid ?? opts.fallbackGrid
  const { fitted, changed } = fitToGrid(block as BlockData, grid)
  const next = changed
    ? issue(
        'warning',
        `グリッド ${grid.cols}x${grid.rows} に収まるよう補正した`
      )
    : state
  return { ...next, blocks: [...next.blocks, fitted] }
}

const applyOverride = (
  state: ParseState,
  block: BlockOverride,
  bp: Breakpoint,
  issue: (s: ParseIssue['severity'], m: string) => ParseState
): ParseState => {
  if (!state.blocks.some((b) => b.label === block.label)) {
    return issue('error', `ラベル "${block.label}" の基本ブロックが無い`)
  }
  if (bp.overrides.some((o) => o.label === block.label)) {
    return issue(
      'error',
      `@bp ${bp.name} でラベル "${block.label}" が重複している`
    )
  }
  const { fitted, changed } = fitToGrid(block, bp.grid)
  const next = changed
    ? issue('warning', `@bp ${bp.name} のグリッドに収まるよう補正した`)
    : state
  const updatedBp = { ...bp, overrides: [...bp.overrides, fitted] }
  return { ...next, breakpoints: [...next.breakpoints.slice(0, -1), updatedBp] }
}

const duplicateLabelIssues = (blocks: BlockData[]): ParseIssue[] => {
  const seen = new Set<string>()
  const dups = blocks.filter((b) => {
    const dup = seen.has(b.label)
    seen.add(b.label)
    return dup
  })
  return [...new Set(dups.map((b) => b.label))].map((label) => ({
    line: 0,
    severity: 'error' as const,
    message: `@bp を使うときラベルは一意にする ("${label}" が重複)`,
  }))
}

export const parseSpanBox = (text: string, opts: ParseOptions): ParseResult => {
  const initial: ParseState = { blocks: [], breakpoints: [], issues: [] }
  const state = text.split('\n').reduce((acc, raw, index) => {
    const line = index + 1
    const { token, error } = lexLine(raw)
    if (error) {
      return {
        ...acc,
        issues: [
          ...acc.issues,
          { line, severity: 'error' as const, message: error },
        ],
      }
    }
    return token ? applyToken(acc, token, line, opts) : acc
  }, initial)

  const labelIssues =
    state.breakpoints.length > 0 ? duplicateLabelIssues(state.blocks) : []
  return {
    doc: {
      grid: state.grid,
      blocks: state.blocks,
      breakpoints: state.breakpoints,
    },
    issues: [...state.issues, ...labelIssues],
  }
}

const LABEL_PAD = 8

const formatBlockLine = (b: BlockOverride) =>
  [
    `${b.label.padEnd(LABEL_PAD)} ${b.x + 1},${b.y + 1}`,
    `${b.width}x${b.height}`,
    b.color,
  ]
    .filter((part) => part !== undefined)
    .join('  ')

export const formatSpanBox = (doc: SpanBoxDoc): string => {
  const header = [`@spanbox ${FORMAT_VERSION}`]
  const grid = doc.grid ? [`@grid ${doc.grid.cols}x${doc.grid.rows}`] : []
  const base = doc.blocks.map(formatBlockLine)
  const bps = doc.breakpoints.flatMap((bp) => [
    '',
    `@bp ${bp.name} ${bp.grid.cols}x${bp.grid.rows}`,
    ...bp.overrides.map(formatBlockLine),
  ])
  return [...header, ...grid, ...base, ...bps].join('\n')
}

/** ブレークポイントでの最終配置。上書きが無いブロックは基本配置を補正して使う。 */
export const resolveBreakpoint = (
  doc: SpanBoxDoc,
  name: string
): BlockData[] => {
  const bp = doc.breakpoints.find((b) => b.name === name)
  if (!bp) return doc.blocks
  return doc.blocks.map((base) => {
    const o = bp.overrides.find((ov) => ov.label === base.label)
    const merged = o ? { ...base, ...o, color: o.color ?? base.color } : base
    return fitToGrid(merged, bp.grid).fitted
  })
}

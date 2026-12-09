import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  FORMAT_RULES,
  formatSpanBox,
  parseSpanBox,
  resolveBreakpoint,
} from '../../components/SpanBox/format'
import {
  buildAgentPrompt,
  extractLayoutText,
} from '../../components/SpanBox/prompt'

const opts = {
  fallbackGrid: { cols: 56, rows: 36 },
  gridLimits: { minCols: 8, maxCols: 96, minRows: 6, maxRows: 64 },
}

const SAMPLE = [
  '@spanbox 1',
  '@grid 56x36',
  '// comment',
  'Header    1,1   56x4   #2563eb',
  'Side      1,5   12x32  #16a34a',
  'Main      13,5  44x32  #f59e0b',
  '',
  '@bp sm 16x60',
  'Header    1,1   16x4',
  'Main      1,5   16x32',
  'Side      1,37  16x8   #15803d',
].join('\n')

describe('parseSpanBox', () => {
  test('仕様書の例をエラー無しで読める', () => {
    const { doc, issues } = parseSpanBox(SAMPLE, opts)
    expect(issues).toEqual([])
    expect(doc.grid).toEqual({ cols: 56, rows: 36 })
    expect(doc.blocks.map((b) => b.label)).toEqual(['Header', 'Side', 'Main'])
    expect(doc.blocks[2]).toMatchObject({ x: 12, y: 4, width: 44, height: 32 })
    expect(doc.breakpoints[0].name).toBe('sm')
    expect(doc.breakpoints[0].overrides[0].color).toBeUndefined()
  })

  test('空白を含むラベルを末尾から確定して読む', () => {
    const { doc } = parseSpanBox('side nav  1,1  2x3  #fff', opts)
    expect(doc.blocks[0]).toMatchObject({ label: 'side nav', width: 2 })
  })

  test('ヘッダ無しの旧形式も読める', () => {
    const { doc, issues } = parseSpanBox('owner    3,11  4x5  #5b8def', opts)
    expect(issues).toEqual([])
    expect(doc.blocks[0]).toMatchObject({ x: 2, y: 10 })
  })

  test.each([
    ['A  0,1  2x2  #fff', '1 始まり'],
    ['A  1,1  0x2  #fff', '1 以上'],
    ['A  1,1  2x2  #12345', '色'],
    ['A  1,1  2x2', '色が必要'],
    ['A  1-1  2x2  #fff', '形式'],
    ['@foo 1', '未知のディレクティブ'],
  ])('不正な行 %s は行番号付きエラー', (line, message) => {
    const { doc, issues } = parseSpanBox(`ok  1,1  1x1  #000\n${line}`, opts)
    expect(doc.blocks).toHaveLength(1)
    expect(issues[0]).toMatchObject({ line: 2, severity: 'error' })
    expect(issues[0].message).toContain(message)
  })

  test('範囲外は補正して warning', () => {
    const { doc, issues } = parseSpanBox('A  55,1  4x2  #fff', opts)
    expect(doc.blocks[0]).toMatchObject({ x: 52, width: 4 })
    expect(issues[0]).toMatchObject({ line: 1, severity: 'warning' })
  })

  test('グリッドの範囲外は error', () => {
    const { issues } = parseSpanBox('@grid 200x10', opts)
    expect(issues[0]).toMatchObject({ line: 1, severity: 'error' })
  })

  test('@bp の未知ラベル・重複ラベルは error', () => {
    const text = [
      'A  1,1  1x1  #000',
      'A  2,2  1x1  #000',
      '@bp sm 8x8',
      'B  1,1  1x1',
    ].join('\n')
    const { issues } = parseSpanBox(text, opts)
    expect(issues.map((i) => i.message).join('\n')).toMatch(
      /"B" の基本ブロックが無い/
    )
    expect(issues.map((i) => i.message).join('\n')).toMatch(/一意/)
  })
})

describe('formatSpanBox', () => {
  test('parse → format → parse で同じ内容になる', () => {
    const first = parseSpanBox(SAMPLE, opts).doc
    const second = parseSpanBox(formatSpanBox(first), opts)
    expect(second.issues).toEqual([])
    expect(second.doc).toEqual(first)
  })
})

describe('resolveBreakpoint', () => {
  test('上書きはラベルで適用し、色は省略時に基本を引き継ぐ', () => {
    const { doc } = parseSpanBox(SAMPLE, opts)
    const sm = resolveBreakpoint(doc, 'sm')
    expect(sm[0]).toMatchObject({
      label: 'Header',
      width: 16,
      color: '#2563eb',
    })
    expect(sm[1]).toMatchObject({ label: 'Side', y: 36, color: '#15803d' })
  })

  test('上書きの無いブロックはグリッドに収まるよう補正', () => {
    const { doc } = parseSpanBox('Wide  1,1  40x2  #000\n@bp sm 16x8', opts)
    expect(resolveBreakpoint(doc, 'sm')[0]).toMatchObject({ x: 0, width: 16 })
  })
})

describe('agent prompt', () => {
  test('仕様書に FORMAT_RULES が同文で載っている', () => {
    const spec = readFileSync(
      join(__dirname, '../../../docs/spanbox-format.md'),
      'utf8'
    )
    for (const rule of FORMAT_RULES) expect(spec).toContain(`- ${rule}`)
  })

  test('プロンプトに規則・レイアウト・依頼が入る', () => {
    const prompt = buildAgentPrompt('A  1,1  1x1  #000', 'スマホ版を作って')
    expect(prompt).toContain(FORMAT_RULES[0])
    expect(prompt).toContain('A  1,1  1x1  #000')
    expect(prompt).toContain('スマホ版を作って')
  })

  test('返答からコードブロックだけ取り出す', () => {
    expect(
      extractLayoutText('はい\n```spanbox\nA  1,1  1x1  #000\n```\n以上')
    ).toBe('A  1,1  1x1  #000')
    expect(extractLayoutText('A  1,1  1x1  #000')).toBe('A  1,1  1x1  #000')
  })
})

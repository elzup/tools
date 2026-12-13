// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import PleccativeTool from '../../components/Pleccative'

// 初回マウント時に 4^7 = 16,384 通りの全数評価が走るため、重いテストと並列実行されても既定の 5s で落ちないようにする
const FULL_SCAN_TIMEOUT_MS = 15_000
vi.setConfig({ testTimeout: FULL_SCAN_TIMEOUT_MS })

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const openPresetCard = (title: string) => {
  const heading = screen.getByText(title, { selector: 'strong' })
  const card = heading.closest('article')
  if (!card) throw new Error(`${title} のカードが無い`)
  fireEvent.click(within(card).getByRole('button', { name: 'エディタで開く' }))
}

describe('PleccativeTool render', () => {
  test('4つのセクションと3×3→4×4の代表パターンが表示される', () => {
    render(<PleccativeTool />)
    expect(screen.getByText(/1\. 代表パターンとこれまでの分類/)).toBeTruthy()
    expect(screen.getByText(/2\. 掛け算表エディタと機械評価/)).toBeTruthy()
    expect(
      screen.getByText(/3\. 構造の分類ツリーと表の編集による変化/)
    ).toBeTruthy()
    expect(
      screen.getByText(/4\. 4\^7 = 16,384 パターンの全数評価/)
    ).toBeTruthy()
    expect(screen.queryByText(/状態遷移図/)).toBeNull()
    expect(screen.getAllByText(/機械評価:/).length).toBeGreaterThan(0)

    const group3 = screen.getByRole('heading', { name: /3×3（記号/ })
    const group4 = screen.getByRole('heading', { name: /4×4（記号/ })
    expect(
      group3.compareDocumentPosition(group4) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  test('メイン画面の説明文は初期で畳まれ、クリックで開く', () => {
    render(<PleccativeTool />)
    expect(
      screen.queryByText(/Pleccative 数は、正（\+）・負（-）に加えて/)
    ).toBeNull()
    expect(screen.queryByText(/4\^7 の16,384通りのうちの群その1/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Pleccative 数とは' }))
    expect(
      screen.getByText(/Pleccative 数は、正（\+）・負（-）に加えて/)
    ).toBeTruthy()

    fireEvent.click(
      screen.getByRole('button', { name: 'V4（クライン四元群） の説明' })
    )
    expect(screen.getByText(/4\^7 の16,384通りのうちの群その1/)).toBeTruthy()
  })

  test('V4 のアイコンボタンでエディタと分類ツリーの現在地が V4 に切り替わる', () => {
    render(<PleccativeTool />)
    openPresetCard('V4（クライン四元群）')
    expect(screen.getByText('機械評価: V4（クライン四元群）')).toBeTruthy()
    expect(
      screen.getByText('編集中の表 #1214 の構造変化（セルを1つ編集した場合）')
    ).toBeTruthy()
    expect(screen.getAllByText('● 編集中').length).toBe(8)
    expect(screen.getAllByText(/✓ 到達済み/).length).toBe(5)
  })

  test('保存した表のカードに掛け算表が表示される', () => {
    render(<PleccativeTool />)
    openPresetCard('C3（3階巡回群）')
    fireEvent.click(screen.getByRole('button', { name: 'この表を保存' }))
    const savedCard = screen
      .getByText('3×3 パターン 1', { selector: 'strong' })
      .closest('article')
    if (!savedCard) throw new Error('保存カードが無い')
    expect(within(savedCard).getAllByRole('table')).toHaveLength(1)
  })

  test('分類ツリーで「結合的（半群）」を選び、エクスプローラへ絞り込みを反映できる', () => {
    render(<PleccativeTool />)
    fireEvent.click(
      screen.getByRole('button', { name: '結合的（半群）: 45通り' })
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: '下のエクスプローラでこの条件を見る ↓',
      })
    )
    expect(screen.getByText(/通りが一致/).textContent).toContain(
      '45 通りが一致'
    )
  })

  test('4^7 エクスプローラで「準群」を押すと 4 通りに絞り込まれる', () => {
    render(<PleccativeTool />)
    fireEvent.click(
      screen.getByRole('button', { name: /準群（うち非結合 2）/ })
    )
    expect(screen.getByText(/通りが一致/).textContent).toContain('4 通りが一致')
  })

  test('循環型からモノイドへの「1歩進める」で表が更新される', () => {
    render(<PleccativeTool />)
    fireEvent.mouseDown(
      screen.getByRole('combobox', { name: 'プリセットを読み込む' })
    )
    fireEvent.click(screen.getByText('4×4: 循環型 |⇄~'))

    expect(
      screen.getByText('編集中の表 #11844 の構造変化（セルを1つ編集した場合）')
    ).toBeTruthy()
    const monoidLabel = screen.getByText('モノイド', {
      selector: 'span',
    }).parentElement
    if (!monoidLabel) throw new Error('モノイドのルート行が無い')
    expect(monoidLabel.textContent).toContain('あと 2 ステップ')

    fireEvent.click(
      within(monoidLabel).getByRole('button', { name: 'この方向へ1歩進める' })
    )
    expect(
      screen.queryByText(
        '編集中の表 #11844 の構造変化（セルを1つ編集した場合）'
      )
    ).toBeNull()
    expect(
      screen.getByText(/編集中の表 #\d+ の構造変化（セルを1つ編集した場合）/)
    ).toBeTruthy()
  })

  test('共有用ビューを開くとスクショ用シートが表示され、閉じるボタンで閉じる', () => {
    render(<PleccativeTool />)
    fireEvent.click(
      screen.getAllByRole('button', { name: /共有用ビュー（スクショ）/ })[0]
    )
    const dialog = screen.getByRole('dialog', { name: '共有用ビュー' })
    expect(
      within(dialog).getByText('Pleccative 数 — 掛け算表パターン集')
    ).toBeTruthy()
    expect(
      within(dialog).getByText('4×4（4^7 = 16,384 通り）の構造フロー図')
    ).toBeTruthy()
    expect(within(dialog).queryByText(/\+ と - は実数と同じ掛け算/)).toBeNull()
    expect(
      within(dialog).queryByRole('checkbox', { name: '説明文' })
    ).toBeNull()
    expect(
      within(dialog).getAllByText('準群（割算可能）').length
    ).toBeGreaterThan(0)
    expect(within(dialog).getByText('#1214')).toBeTruthy()

    fireEvent.click(
      within(dialog).getByRole('button', { name: /保存した表（0）/ })
    )
    expect(
      within(dialog).getByText(/まだ保存された表がありません/)
    ).toBeTruthy()

    fireEvent.click(
      within(dialog).getByRole('button', { name: /閉じる \(Esc\)/ })
    )
    expect(screen.queryByRole('dialog', { name: '共有用ビュー' })).toBeNull()
  })
})

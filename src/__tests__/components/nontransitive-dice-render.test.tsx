// @vitest-environment happy-dom
// 計算は nontransitive-dice.test.ts で見ているので、ここは「マウントしてプリセット切替と目の編集に追従するか」だけを見る

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import NontransitiveDice from '../../components/NontransitiveDice'

afterEach(cleanup)

describe('NontransitiveDice render', () => {
  test('初期表示で 4 すくみの 1 周と勝ち越し表が出る', () => {
    render(<NontransitiveDice />)
    expect(screen.getByText(/A → D → C → B → A/)).toBeTruthy()
    expect(screen.getAllByText('2/3').length).toBeGreaterThan(0)
  })

  test('3 すくみのプリセットに切り替わる', () => {
    render(<NontransitiveDice />)
    // 上のデモ選択と下の一覧に同名のボタンがあるので、上 (先頭) を押す
    fireEvent.click(screen.getAllByRole('button', { name: '3 すくみ' })[0])
    expect(screen.getByText(/A → B → C → A/)).toBeTruthy()
    expect(screen.getByText(/7\/12 で勝つ/)).toBeTruthy()
  })

  test('目を普通のサイコロにするとすくみが崩れる', () => {
    render(<NontransitiveDice />)
    const input = screen.getByLabelText('A の目')
    fireEvent.change(input, { target: { value: '1,2,3,4,5,6' } })
    expect(screen.getByText(/すくみになっていない/)).toBeTruthy()
  })
})

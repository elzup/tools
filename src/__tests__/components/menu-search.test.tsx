// @vitest-environment happy-dom
// 絞り込みの判定は page-meta.test.ts で見ているので、ここはメニューの表示が追従するかだけを見る

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Menu from '../../components/Menu'

afterEach(cleanup)

const input = () => screen.getByLabelText('ページをキーワードで絞り込み')

describe('Menu の絞り込み', () => {
  test('入力した語に合うページだけが残り件数が出る', () => {
    render(<Menu currentPath="/" />)
    expect(screen.getByText('Recent')).toBeTruthy()
    fireEvent.change(input(), { target: { value: 'さいころ' } })
    expect(screen.getByText('4 すくみのサイコロ')).toBeTruthy()
    expect(screen.getByText('3D サイコロ')).toBeTruthy()
    expect(screen.queryByText('ルーレット')).toBeNull()
    expect(screen.queryByText('Recent')).toBeNull()
    expect(screen.getByText(/^\d+ 件$/)).toBeTruthy()
  })

  test('合うページが無ければその旨を出す', () => {
    render(<Menu currentPath="/" />)
    fireEvent.change(input(), { target: { value: 'zzzz存在しない' } })
    expect(screen.getByText(/に合うページはありません/)).toBeTruthy()
  })

  test('タグを押すとその語で絞り込み、もう一度押すと解除する', () => {
    render(<Menu currentPath="/" />)
    const tag = screen.getByRole('button', { name: 'シミュレーション' })
    fireEvent.click(tag)
    expect((input() as HTMLInputElement).value).toBe('シミュレーション')
    expect(tag.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(tag)
    expect((input() as HTMLInputElement).value).toBe('')
  })
})

import styled from 'styled-components'
import { colors } from './theme'

type Props = {
  query: string
  onChange: (query: string) => void
  tags: string[]
  hitCount: number | null
}

// フッターは常に暗い地なので、テーマに関係なく白系で固定する
export const MenuSearch = ({ query, onChange, tags, hitCount }: Props) => (
  <Wrap>
    <InputRow>
      <Input
        type="search"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        placeholder="キーワードで絞り込み (例: 確率 物理 wasm)"
        aria-label="ページをキーワードで絞り込み"
      />
      {hitCount !== null && <Count>{hitCount} 件</Count>}
    </InputRow>
    <Tags>
      {tags.map((tag) => {
        const isActive = query.trim() === tag
        return (
          <Tag
            key={tag}
            type="button"
            $active={isActive}
            aria-pressed={isActive}
            onClick={() => onChange(isActive ? '' : tag)}
          >
            {tag}
          </Tag>
        )
      })}
    </Tags>
  </Wrap>
)

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 1.5rem;
`

const InputRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`

const Input = styled.input`
  flex: 1;
  max-width: 420px;
  min-width: 0;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-size: 0.875rem;
  &::placeholder {
    color: rgba(255, 255, 255, 0.5);
  }
  &:hover {
    border-color: rgba(255, 255, 255, 0.45);
  }
  &:focus-visible {
    outline: none;
    border-color: rgba(255, 255, 255, 0.85);
    background: rgba(255, 255, 255, 0.12);
  }
`

const Count = styled.span`
  font-size: 0.8rem;
  opacity: 0.7;
  white-space: nowrap;
`

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`

const Tag = styled.button<{ $active: boolean }>`
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: ${({ $active }) =>
    $active ? 'rgba(255, 255, 255, 0.9)' : 'transparent'};
  color: ${({ $active }) => ($active ? colors.surface.darker : '#fff')};
  font-size: 0.75rem;
  cursor: pointer;
  &:hover {
    background: ${({ $active }) =>
      $active ? '#fff' : 'rgba(255, 255, 255, 0.14)'};
    color: ${({ $active }) => ($active ? colors.surface.darker : '#fff')};
  }
  &:focus-visible {
    outline: 2px solid rgba(255, 255, 255, 0.85);
    outline-offset: 1px;
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`

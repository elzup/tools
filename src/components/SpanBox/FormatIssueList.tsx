import styled from 'styled-components'
import type { ParseIssue } from './format'

type Props = { issues: ParseIssue[] }

/** TEXT パネル下に出すパース結果。行番号付きで人にもエージェントにも直す場所が分かるようにする */
export const FormatIssueList = ({ issues }: Props) => {
  if (issues.length === 0) return null
  return (
    <List role="status" aria-label="TEXT の問題">
      {issues.map((issue, index) => (
        <Item key={index} $severity={issue.severity}>
          {issue.line > 0 ? `line ${issue.line}: ` : ''}
          {issue.message}
        </Item>
      ))}
    </List>
  )
}

const List = styled.ul`
  flex-shrink: 0;
  max-height: 30%;
  margin: 0;
  padding: 6px 8px;
  overflow: auto;
  list-style: none;
  border: 1px solid #e3c8c8;
  border-radius: 6px;
  background: #fdf6f6;
  font-family: 'SF Mono', Monaco, 'Cascadia Code', monospace;
  font-size: 0.72rem;
  line-height: 1.5;
`

const Item = styled.li<{ $severity: ParseIssue['severity'] }>`
  color: ${(p) => (p.$severity === 'error' ? '#b91c1c' : '#a16207')};
`

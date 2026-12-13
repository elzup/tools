import { IconButton, Tooltip } from '@mui/material'
import { faPenToSquare } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import styled from 'styled-components'
import { SYMS_BY_SIZE } from '../../lib/pleccative/grid'
import type {
  CellVal,
  Grid,
  Sym,
  TableMetrics,
  TableSize,
} from '../../lib/pleccative/types'

export const SYM_STYLE: Record<Sym, { color: string; bg: string }> = {
  '+': { color: '#2e7d32', bg: '#e8f5e9' },
  '-': { color: '#c62828', bg: '#ffebee' },
  '|': { color: '#6a1b9a', bg: '#f3e5f5' },
  '~': { color: '#e65100', bg: '#fff3e0' },
}

export const SymText = ({ value }: { value: CellVal }) => {
  if (value === null) return <Unknown>?</Unknown>
  return <span style={{ color: SYM_STYLE[value].color }}>{value}</span>
}

const Unknown = styled.span`
  color: #999;
`

const MiniWrap = styled.table<{ $size: TableSize; $large: boolean }>`
  border-collapse: separate;
  border-spacing: ${({ $large }) => ($large ? '3px' : '2px')};
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
  font-size: ${({ $size, $large }) =>
    $large ? '15px' : $size === 3 ? '14px' : '12px'};
  th,
  td {
    width: ${({ $size, $large }) =>
      $large ? '30px' : $size === 3 ? '26px' : '22px'};
    height: ${({ $size, $large }) =>
      $large ? '30px' : $size === 3 ? '26px' : '22px'};
    text-align: center;
    padding: 0;
  }
  th {
    color: #555;
    font-weight: 600;
  }
`

const MiniCell = styled.td<{ $val: CellVal; $diag: boolean }>`
  border-radius: 4px;
  background: ${({ $val }) => ($val === null ? '#fafafa' : SYM_STYLE[$val].bg)};
  color: ${({ $val }) => ($val === null ? '#aaa' : SYM_STYLE[$val].color)};
  border: ${({ $val }) => ($val === null ? '1px dashed #ccc' : '1px solid transparent')};
  outline: ${({ $diag }) => ($diag ? '1.5px solid #1976d2' : 'none')};
  outline-offset: -1.5px;
`

export const MiniTable = ({
  grid,
  size,
  large = false,
}: {
  grid: Grid
  size: TableSize
  large?: boolean
}) => {
  const syms = SYMS_BY_SIZE[size]
  return (
    <MiniWrap $size={size} $large={large}>
      <thead>
        <tr>
          <th>×</th>
          {syms.map((s) => (
            <th key={s}>
              <SymText value={s} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {grid.map((row, i) => (
          <tr key={syms[i]}>
            <th>
              <SymText value={syms[i]} />
            </th>
            {row.map((val, j) => (
              <MiniCell key={syms[j]} $val={val} $diag={i === j}>
                {val ?? '?'}
              </MiniCell>
            ))}
          </tr>
        ))}
      </tbody>
    </MiniWrap>
  )
}

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`

const Chip = styled.span<{ $tone: 'ok' | 'warn' | 'info' | 'muted' }>`
  font-size: 11px;
  line-height: 1.4;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 600;
  color: ${({ $tone }) =>
    $tone === 'ok'
      ? '#1b5e20'
      : $tone === 'warn'
        ? '#b71c1c'
        : $tone === 'info'
          ? '#0d47a1'
          : '#555'};
  background: ${({ $tone }) =>
    $tone === 'ok'
      ? '#e8f5e9'
      : $tone === 'warn'
        ? '#ffebee'
        : $tone === 'info'
          ? '#e3f2fd'
          : '#eeeeee'};
`

export const MetricChips = ({ metrics: m }: { metrics: TableMetrics }) => (
  <ChipRow>
    {m.groupKind ? (
      <Chip $tone="ok">{m.groupKind} 群</Chip>
    ) : m.isAssociative ? (
      <Chip $tone="ok">
        {m.undefinedCount > 0 ? '定義域内で結合的' : '結合的'}
      </Chip>
    ) : (
      <Chip $tone="warn">
        非結合 {m.assocViolations}/{m.definedTriples}
      </Chip>
    )}
    {m.isQuasigroup && <Chip $tone="info">準群（割算可能）</Chip>}
    {m.identity !== null && <Chip $tone="muted">単位元 {m.identity}</Chip>}
    {m.isPowerAssociative === false && <Chip $tone="warn">非冪結合</Chip>}
    {m.absorbing.length > 0 && (
      <Chip $tone="warn">零元 {m.absorbing.join(', ')}</Chip>
    )}
    {!m.isCommutative && <Chip $tone="warn">非可換</Chip>}
    {m.undefinedCount > 0 && (
      <Chip $tone="muted">未定義 {m.undefinedCount}</Chip>
    )}
  </ChipRow>
)

const OpenIconButton = styled(IconButton)`
  align-self: flex-end;
  padding: 4px;
  color: #1976d2;
  &:hover {
    background: #e3f2fd;
    color: #0d47a1;
  }
`

export const OpenInEditorButton = ({ onClick }: { onClick: () => void }) => (
  <Tooltip title="エディタで開く">
    <OpenIconButton size="small" aria-label="エディタで開く" onClick={onClick}>
      <FontAwesomeIcon icon={faPenToSquare} style={{ fontSize: 13 }} />
    </OpenIconButton>
  </Tooltip>
)

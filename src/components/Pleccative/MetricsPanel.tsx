import { Typography } from '@mui/material'
import { useMemo } from 'react'
import styled from 'styled-components'
import {
  GROUP_LABELS,
  evaluateTable,
  suggestName,
  summarizeMetrics,
} from '../../lib/pleccative/evaluate'
import { SYMS_BY_SIZE } from '../../lib/pleccative/grid'
import type { Grid, TableSize } from '../../lib/pleccative/types'

const Table = styled.table`
  border-collapse: collapse;
  margin-top: 8px;
  width: 100%;
  font-size: 13px;
  th,
  td {
    border-bottom: 1px solid #e0e0e0;
    padding: 4px 8px;
    text-align: left;
    vertical-align: top;
  }
  th {
    width: 130px;
    color: #555;
    font-weight: 600;
    white-space: nowrap;
  }
`

const Counterexample = styled.code`
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  color: #b71c1c;
  overflow-wrap: anywhere;
`

export const MetricsPanel = ({
  grid,
  size,
}: {
  grid: Grid
  size: TableSize
}) => {
  const m = useMemo(() => evaluateTable(grid, size), [grid, size])
  const syms = SYMS_BY_SIZE[size]

  return (
    <div>
      <Typography variant="subtitle1" fontWeight="bold">
        機械評価: {suggestName(m)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {summarizeMetrics(m)}
      </Typography>
      <Table>
        <tbody>
          <tr>
            <th>可換性</th>
            <td>
              {m.isCommutative ? (
                'あり（a*b = b*a）'
              ) : (
                <>
                  なし
                  <Counterexample>{m.firstCommCounterexample}</Counterexample>
                </>
              )}
            </td>
          </tr>
          <tr>
            <th>結合律</th>
            <td>
              {m.isAssociative
                ? m.undefinedCount > 0
                  ? `定義域内で結合的（${m.definedTriples}/${m.definedTriples} トリプル一致）`
                  : `結合的（${m.definedTriples}/${m.definedTriples} トリプル一致）`
                : `非結合（${m.assocViolations}/${m.definedTriples} トリプル違反）`}
              {m.firstAssocCounterexample && (
                <Counterexample>{m.firstAssocCounterexample}</Counterexample>
              )}
            </td>
          </tr>
          <tr>
            <th>冪結合性</th>
            <td>
              {m.isPowerAssociative === null
                ? '判定不可（未定義セルあり）'
                : m.isPowerAssociative
                  ? 'あり（1元の累乗が括弧の付け方で一意）'
                  : 'なし（同じ元の累乗が括弧で分裂）'}
            </td>
          </tr>
          <tr>
            <th>準群（ラテン方格）</th>
            <td>
              {m.isQuasigroup
                ? 'あり（全行・全列に全記号が1回ずつ。割り算可能）'
                : 'なし'}
            </td>
          </tr>
          <tr>
            <th>単位元</th>
            <td>{m.identity ?? 'なし'}</td>
          </tr>
          {m.identity !== null && (
            <tr>
              <th>逆元</th>
              <td>
                {syms
                  .map((s) => `${s} → ${m.inverses[s] ?? 'なし'}`)
                  .join(', ')}
              </td>
            </tr>
          )}
          <tr>
            <th>冪等元 (x²=x)</th>
            <td>{m.idempotents.join(', ') || 'なし'}</td>
          </tr>
          <tr>
            <th>吸収元 (z*x=z)</th>
            <td>{m.absorbing.join(', ') || 'なし'}</td>
          </tr>
          <tr>
            <th>群との同型</th>
            <td>
              {m.groupKind
                ? GROUP_LABELS[m.groupKind]
                : m.isAssociative && m.identity !== null
                  ? 'モノイド（群ではない）'
                  : '群ではない'}
            </td>
          </tr>
        </tbody>
      </Table>
    </div>
  )
}

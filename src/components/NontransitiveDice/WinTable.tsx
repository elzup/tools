import { alpha, useTheme } from '@mui/material'
import styled from 'styled-components'

import { DIE_NAMES, type Duel, beats, fraction } from './dice'

type Pair = { i: number; j: number }

type Props = {
  exact: Duel[][]
  simulated: Duel[][]
  colors: readonly string[]
  selected: Pair | null
  onSelect: (pair: Pair) => void
}

const pct = (d: Duel, key: 'win' | 'lose' | 'tie') =>
  `${((d[key] / d.total) * 100).toFixed(1)}%`

export const WinTable = ({
  exact,
  simulated,
  colors,
  selected,
  onSelect,
}: Props) => {
  const { palette } = useTheme()
  const tint = (d: Duel) => {
    if (beats(d)) return alpha(palette.success.main, 0.18)
    if (d.win < d.lose) return alpha(palette.error.main, 0.14)
    return 'transparent'
  }

  return (
    <Table>
      <thead>
        <tr>
          <th>自分 ＼ 相手</th>
          {exact.map((_, j) => (
            <th key={DIE_NAMES[j]} style={{ color: colors[j] }}>
              {DIE_NAMES[j]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {exact.map((row, i) => (
          <tr key={DIE_NAMES[i]}>
            <th style={{ color: colors[i] }}>{DIE_NAMES[i]}</th>
            {row.map((d, j) => {
              if (i === j) return <td key={DIE_NAMES[j]}>—</td>
              const isSelected = selected?.i === i && selected?.j === j
              return (
                <td
                  key={DIE_NAMES[j]}
                  style={{
                    background: tint(d),
                    outline: isSelected
                      ? `2px solid ${palette.primary.main}`
                      : undefined,
                  }}
                >
                  <CellButton type="button" onClick={() => onSelect({ i, j })}>
                    <Big>{fraction(d.win, d.total)}</Big>
                    <Bar>
                      <span
                        style={{
                          flex: d.win,
                          background: palette.success.main,
                        }}
                      />
                      <span
                        style={{
                          flex: d.tie,
                          background: palette.text.disabled,
                        }}
                      />
                      <span
                        style={{ flex: d.lose, background: palette.error.main }}
                      />
                    </Bar>
                    <Small>
                      勝 {pct(simulated[i][j], 'win')}
                      {d.tie > 0 && ` / 分 ${pct(simulated[i][j], 'tie')}`}
                    </Small>
                  </CellButton>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

const Table = styled.table`
  border-collapse: collapse;
  width: 100%;
  max-width: 560px;
  th,
  td {
    border: 1px solid rgba(127, 127, 127, 0.35);
    padding: 0;
    text-align: center;
  }
  th {
    padding: 6px;
    font-size: 15px;
  }
`

const CellButton = styled.button`
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 8px 4px;
  color: inherit;
  &:focus-visible {
    outline: 2px solid currentColor;
  }
`

const Big = styled.span`
  font-size: 18px;
  font-weight: bold;
`

const Bar = styled.span`
  display: flex;
  width: 80%;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
`

const Small = styled.span`
  font-size: 11px;
  opacity: 0.8;
  white-space: nowrap;
`

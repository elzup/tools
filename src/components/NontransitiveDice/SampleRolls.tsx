import { Typography, useTheme } from '@mui/material'
import styled from 'styled-components'

import { DIE_NAMES, type Faces, mulberry32, rollPair } from './dice'

type Props = {
  a: Faces
  b: Faces
  i: number
  j: number
  seed: number
  colors: readonly string[]
}

const SAMPLE_COUNT = 30
// 表の集計と同じ seed から別系列を引くためのずらし幅 (値に意味はない)
const SAMPLE_SEED_OFFSET = 7919

export const SampleRolls = ({ a, b, i, j, seed, colors }: Props) => {
  const { palette } = useTheme()
  const rolls = rollPair(
    a,
    b,
    SAMPLE_COUNT,
    mulberry32(seed * SAMPLE_SEED_OFFSET + i * 7 + j)
  )
  const wins = rolls.filter((r) => r.a > r.b).length
  const loses = rolls.filter((r) => r.a < r.b).length
  const mark = (x: number, y: number) => {
    if (x > y) return { text: '○', color: palette.success.main }
    if (x < y) return { text: '×', color: palette.error.main }
    return { text: '△', color: palette.text.secondary }
  }

  return (
    <div>
      <Typography variant="body2">
        <b style={{ color: colors[i] }}>{DIE_NAMES[i]}</b> 対{' '}
        <b style={{ color: colors[j] }}>{DIE_NAMES[j]}</b> を {SAMPLE_COUNT} 回:{' '}
        {DIE_NAMES[i]} の {wins} 勝 {loses} 敗
        {SAMPLE_COUNT - wins - loses > 0 &&
          ` ${SAMPLE_COUNT - wins - loses} 分`}
      </Typography>
      <List>
        {rolls.map((r, k) => {
          const m = mark(r.a, r.b)
          return (
            <Item key={k}>
              <span style={{ color: colors[i] }}>{r.a}</span>
              <span style={{ color: m.color }}>{m.text}</span>
              <span style={{ color: colors[j] }}>{r.b}</span>
            </Item>
          )
        })}
      </List>
    </div>
  )
}

const List = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
`

const Item = styled.span`
  display: inline-flex;
  gap: 3px;
  padding: 2px 6px;
  border: 1px solid rgba(127, 127, 127, 0.35);
  border-radius: 4px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
`

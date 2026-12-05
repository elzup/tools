import { Button, Typography } from '@mui/material'
import { Fragment } from 'react'
import styled from 'styled-components'

import {
  cycleHasTie,
  dieType,
  distinctCount,
  duelMatrix,
  findCycle,
  fraction,
} from './dice'
import { GROUP_LABELS, PRESETS, type PresetGroup } from './presets'

type Props = { onLoad: (id: string) => void }

const GROUPS = Object.keys(GROUP_LABELS) as PresetGroup[]

const sumText = (dice: readonly (readonly number[])[]) => {
  const sums = dice.map((d) => d.reduce((a, b) => a + b, 0))
  return sums.every((s) => s === sums[0]) ? `全部 ${sums[0]}` : 'ばらばら'
}

const typesText = (dice: readonly (readonly number[])[]) => {
  const types = dice.map(dieType)
  return types.every((t) => t === types[0])
    ? `${types[0]} だけ`
    : types.join('・')
}

const summarize = () =>
  PRESETS.map((p) => {
    const matrix = duelMatrix(p.dice)
    const cycle = findCycle(matrix)
    const weakest = cycle?.reduce((a, b) => (b.p < a.p ? b : a))
    const d = weakest ? matrix[weakest.from][weakest.to] : null
    return {
      ...p,
      types: typesText(p.dice),
      cycleText: cycle ? `${p.dice.length} すくみ` : 'すくまない',
      kinds: distinctCount(p.dice),
      sums: sumText(p.dice),
      tie: cycle ? (cycleHasTie(matrix, cycle) ? 'あり' : 'なし') : '—',
      weakest: d ? fraction(d.win, d.total) : '—',
    }
  })

export const PresetSummary = ({ onLoad }: Props) => {
  const rows = summarize()
  return (
    <div>
      <Typography variant="h6" component="h2">
        デモ一覧
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        条件に合う組み合わせを探し、いちばん弱い矢印が最も強くなったものを載せている。値の種類は、引き分け無しなら
        3 すくみで 5 種、4 すくみで 6
        種より減らせない。等差のように左右対称な目は、平均の大小で勝ち越しが決まるのですくまない。
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        勝率には上限がある。4 すくみの矢印を 4 本とも 2/3
        より強くすることは、面数や目をどう選んでもできない (6
        面の最初の組がもう上限)。4 個を同時に振っても A &gt; B &gt; C &gt; D
        &gt; A が全部成り立つことはないので、4 本の勝率の平均も 75%
        を超えない。面数を混ぜて強くなるのは 3 すくみで、6 面だけなら 7/12
        止まりのところを上限 61.8% に近づけられる。
      </Typography>
      <Scroll>
        <Table>
          <thead>
            <tr>
              <th>デモ</th>
              <th>面数</th>
              <th>すくみ</th>
              <th>値の種類</th>
              <th>合計</th>
              <th>矢印に引き分け</th>
              <th>最弱の矢印</th>
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((group) => (
              <Fragment key={group}>
                <tr>
                  <GroupCell colSpan={7}>{GROUP_LABELS[group]}</GroupCell>
                </tr>
                {rows
                  .filter((r) => r.group === group)
                  .map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Button size="small" onClick={() => onLoad(r.id)}>
                          {r.label}
                        </Button>
                      </td>
                      <td>{r.types}</td>
                      <td>{r.cycleText}</td>
                      <td>{r.kinds} 種</td>
                      <td>{r.sums}</td>
                      <td>{r.tie}</td>
                      <td>{r.weakest}</td>
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </Table>
      </Scroll>
    </div>
  )
}

const Scroll = styled.div`
  overflow-x: auto;
`

const Table = styled.table`
  border-collapse: collapse;
  white-space: nowrap;
  th,
  td {
    border-bottom: 1px solid rgba(127, 127, 127, 0.35);
    padding: 2px 10px;
    text-align: left;
    font-size: 14px;
  }
`

const GroupCell = styled.td`
  && {
    padding-top: 10px;
    font-size: 12px;
    opacity: 0.7;
  }
`

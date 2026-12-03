import {
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'
import styled from 'styled-components'

import { CycleDiagram } from './CycleDiagram'
import { DiceCard } from './DiceCard'
import {
  DIE_NAMES,
  type Faces,
  MAX_DICE,
  duelMatrix,
  findCycle,
  fraction,
  parseFaces,
  simulateMatrix,
} from './dice'
import { PresetPicker } from './PresetPicker'
import { PRESETS } from './presets'
import { PresetSummary } from './PresetSummary'
import { SampleRolls } from './SampleRolls'
import { WinTable } from './WinTable'

const DIE_COLORS = [
  '#c62828',
  '#1565c0',
  '#2e7d32',
  '#e65100',
  '#6a1b9a',
  '#00838f',
]
const ROLL_STEPS = [100, 1000, 10000, 100000]
const DEFAULT_ROLLS = 10000
const NEW_DIE_TEXT = '1, 2, 3, 4, 5, 6'
const MIN_DICE = 2

const toText = (faces: Faces) => faces.join(', ')

const NontransitiveDice = () => {
  const [presetId, setPresetId] = useState<string | null>(PRESETS[0].id)
  const [texts, setTexts] = useState(PRESETS[0].dice.map(toText))
  const [rolls, setRolls] = useState(DEFAULT_ROLLS)
  const [seed, setSeed] = useState(1)
  const [selected, setSelected] = useState<{ i: number; j: number } | null>({
    i: 1,
    j: 0,
  })

  const dice = useMemo(() => {
    const parsed = texts.map(parseFaces)
    return parsed.every((f): f is number[] => f !== null) ? parsed : null
  }, [texts])
  const exact = useMemo(() => (dice ? duelMatrix(dice) : null), [dice])
  const cycle = useMemo(() => (exact ? findCycle(exact) : null), [exact])

  const loadPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id)
    if (!preset) return
    setPresetId(id)
    setTexts(preset.dice.map(toText))
    setSelected({ i: 1, j: 0 })
  }
  const editText = (index: number, text: string) => {
    setPresetId(null)
    setTexts(texts.map((t, i) => (i === index ? text : t)))
  }
  const addDie = () => {
    setPresetId(null)
    setTexts([...texts, NEW_DIE_TEXT])
  }
  const removeDie = (index: number) => {
    setPresetId(null)
    setTexts(texts.filter((_, i) => i !== index))
    setSelected(null)
  }

  return (
    <Wrap>
      <Typography>
        どのサイコロにも、それに勝ち越す別のサイコロがある。相手に先に選ばせれば、後から選ぶ側がいつも有利になる。デモを選ぶか目を書き換えると、勝ち越しの表と矢印図が変わる。表のマスを押すとその組の出目を
        1 回ずつ見られる。
      </Typography>

      <PresetPicker presetId={presetId} onLoad={loadPreset} />

      <Row>
        {texts.map((text, i) => (
          <DiceCard
            key={DIE_NAMES[i]}
            index={i}
            text={text}
            color={DIE_COLORS[i]}
            canRemove={texts.length > MIN_DICE}
            onChange={(t) => editText(i, t)}
            onRemove={() => removeDie(i)}
          />
        ))}
        {texts.length < MAX_DICE && (
          <Button variant="outlined" onClick={addDie}>
            ＋ サイコロを足す
          </Button>
        )}
      </Row>

      {exact && dice ? (
        <Body
          dice={dice}
          exact={exact}
          cycle={cycle}
          rolls={rolls}
          seed={seed}
          selected={selected}
          onSelect={setSelected}
        />
      ) : (
        <Typography color="error">目の入力を直すと表が出ます</Typography>
      )}

      <Row>
        <Typography variant="body2">1 組あたりの試行回数</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={rolls}
          onChange={(_, v) => v !== null && setRolls(v)}
        >
          {ROLL_STEPS.map((n) => (
            <ToggleButton key={n} value={n}>
              {n.toLocaleString()}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Button variant="contained" onClick={() => setSeed((s) => s + 1)}>
          振り直す
        </Button>
      </Row>

      <PresetSummary onLoad={loadPreset} />
    </Wrap>
  )
}

type BodyProps = {
  dice: Faces[]
  exact: ReturnType<typeof duelMatrix>
  cycle: ReturnType<typeof findCycle>
  rolls: number
  seed: number
  selected: { i: number; j: number } | null
  onSelect: (pair: { i: number; j: number }) => void
}

const cycleText = (
  exact: ReturnType<typeof duelMatrix>,
  cycle: ReturnType<typeof findCycle>
) => {
  if (!cycle) return '全員を 1 周するすくみになっていない'
  const weakest = cycle.reduce((a, b) => (b.p < a.p ? b : a))
  const d = exact[weakest.from][weakest.to]
  const names = [
    ...cycle.map((e) => DIE_NAMES[e.from]),
    DIE_NAMES[cycle[0].from],
  ]
  return `${names.join(' → ')} (矢印の先に勝ち越す。いちばん弱い矢印でも ${fraction(d.win, d.total)} で勝つ)`
}

const Body = ({
  dice,
  exact,
  cycle,
  rolls,
  seed,
  selected,
  onSelect,
}: BodyProps) => {
  const simulated = useMemo(
    () => simulateMatrix(dice, rolls, seed),
    [dice, rolls, seed]
  )
  const pair =
    selected && selected.i < dice.length && selected.j < dice.length
      ? selected
      : null
  return (
    <>
      <Typography fontWeight="bold">{cycleText(exact, cycle)}</Typography>
      <Grid>
        <CycleDiagram matrix={exact} cycle={cycle} colors={DIE_COLORS} />
        <WinTable
          exact={exact}
          simulated={simulated}
          colors={DIE_COLORS}
          selected={pair}
          onSelect={onSelect}
        />
      </Grid>
      {pair && (
        <SampleRolls
          a={dice[pair.i]}
          b={dice[pair.j]}
          i={pair.i}
          j={pair.j}
          seed={seed}
          colors={DIE_COLORS}
        />
      )}
    </>
  )
}

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 32px;
`

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`

const Grid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
`

export default NontransitiveDice

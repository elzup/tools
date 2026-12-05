import { IconButton, TextField } from '@mui/material'
import { FaTimes } from 'react-icons/fa'
import styled from 'styled-components'

import { DIE_NAMES, dieType, parseFaces } from './dice'

type Props = {
  index: number
  text: string
  color: string
  canRemove: boolean
  onChange: (text: string) => void
  onRemove: () => void
}

export const DiceCard = (p: Props) => {
  const faces = parseFaces(p.text)
  return (
    <Card style={{ borderColor: p.color }}>
      <Head style={{ background: p.color }}>
        <span>
          {DIE_NAMES[p.index]}
          {faces && <Type>{dieType(faces)}</Type>}
        </span>
        {p.canRemove && (
          <IconButton
            size="small"
            aria-label={`${DIE_NAMES[p.index]} を外す`}
            onClick={p.onRemove}
            sx={{
              color: '#fff',
              '&:hover': { color: '#fff', background: 'rgba(0,0,0,0.2)' },
            }}
          >
            <FaTimes size={12} />
          </IconButton>
        )}
      </Head>
      <Faces
        style={{
          gridTemplateColumns: `repeat(${columnsFor(faces?.length ?? 6)}, 1fr)`,
        }}
      >
        {(faces ?? []).map((v, i) => (
          <Face key={i} style={{ borderColor: p.color }}>
            {v}
          </Face>
        ))}
      </Faces>
      <Stat>
        {faces
          ? `合計 ${sumOf(faces)} / 平均 ${(sumOf(faces) / faces.length).toFixed(2)}`
          : ' '}
      </Stat>
      <TextField
        size="small"
        value={p.text}
        onChange={(e) => p.onChange(e.target.value)}
        error={faces === null}
        helperText={faces === null ? '整数を 2〜20 個、カンマ区切り' : ' '}
        inputProps={{ 'aria-label': `${DIE_NAMES[p.index]} の目` }}
      />
    </Card>
  )
}

// 面数で割り切れる列数にして、d8 は 4×2・d20 は 5×4 のように端数の行を作らない
const columnsFor = (n: number) =>
  n % 6 === 0 ? 6 : n % 5 === 0 ? 5 : n % 4 === 0 ? 4 : 6

const sumOf = (faces: readonly number[]) => faces.reduce((a, b) => a + b, 0)

const Stat = styled.span`
  padding: 0 8px;
  font-size: 12px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
`

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 168px;
  border: 2px solid;
  border-radius: 8px;
  overflow: hidden;
  padding-bottom: 4px;
  .MuiTextField-root {
    margin: 0 8px;
  }
`

const Head = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 32px;
  padding: 0 4px 0 10px;
  color: #fff;
  font-weight: bold;
  font-size: 18px;
`

const Type = styled.span`
  margin-left: 6px;
  font-size: 12px;
  font-weight: normal;
  opacity: 0.9;
`

const Faces = styled.div`
  display: grid;
  gap: 4px;
  padding: 0 8px;
  min-height: 24px;
`

const Face = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  border: 1.5px solid;
  border-radius: 4px;
  font-size: 13px;
  font-weight: bold;
`

import styled from 'styled-components'
import { type BloomFilter, getBit } from '../../lib/bloom-filter'

// これ以上多いと 1 マスが潰れて読めないため省略する
export const GRID_BIT_LIMIT = 4096
const GRID_COLUMNS = 64

type Props = {
  filter: BloomFilter
  /** 判定中の単語が使うビット位置 (オレンジで強調) */
  highlight: readonly number[]
}

const BitGrid = ({ filter, highlight }: Props) => {
  if (filter.size > GRID_BIT_LIMIT) {
    return (
      <Note>
        ビット数が {GRID_BIT_LIMIT.toLocaleString()}{' '}
        を超えたためビットマップは省略 (現在 {filter.size.toLocaleString()} bit)
      </Note>
    )
  }
  const highlightSet = new Set(highlight)
  return (
    <Grid>
      {Array.from({ length: filter.size }, (_, pos) => (
        <Cell
          key={pos}
          data-on={getBit(filter, pos) === 1 || undefined}
          data-hl={highlightSet.has(pos) || undefined}
        />
      ))}
    </Grid>
  )
}

const Note = styled.p`
  color: #666;
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(${GRID_COLUMNS}, 1fr);
  gap: 1px;
  max-width: 640px;
  background: #ccc;
  border: 1px solid #ccc;
`

const Cell = styled.div`
  aspect-ratio: 1;
  background: #f5f5f5;
  &[data-on] {
    background: #3f51b5;
  }
  &[data-hl] {
    background: #ffe0b2;
  }
  &[data-on][data-hl] {
    background: #ff9800;
  }
`

export default BitGrid

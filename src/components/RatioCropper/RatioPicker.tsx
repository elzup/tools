import { Button, Popover, Typography } from '@mui/material'
import { useState } from 'react'
import styled from 'styled-components'
import {
  findRatio,
  isSquare,
  orient,
  type Ratio,
  RATIOS,
  ratioLabel,
  ratioShort,
} from './geometry'

type Value = { ratioId: string; isLandscape: boolean }

type Props = Value & {
  onChange: (v: Value) => void
}

// 正方形は向きを持たないので縦長グループにだけ置く
const GROUPS: { label: string; isLandscape: boolean; ratios: Ratio[] }[] = [
  { label: '縦長', isLandscape: false, ratios: RATIOS },
  {
    label: '横長',
    isLandscape: true,
    ratios: RATIOS.filter((r) => !isSquare(r)),
  },
]

const SHAPE_BTN_PX = 22
const SHAPE_OPT_PX = 40

/** 比率を「形」で見せる。box px の正方形に収まるように縦横を決める */
const Shape = ({ ar, box }: { ar: number; box: number }) => (
  <ShapeBox style={{ width: box, height: box }}>
    <i
      style={{
        width: ar < 1 ? box * ar : box,
        height: ar < 1 ? box : box / ar,
      }}
    />
  </ShapeBox>
)

const RatioPicker = ({ ratioId, isLandscape, onChange }: Props) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const cur = findRatio(ratioId)
  const isCurLandscape = isLandscape && !isSquare(cur)

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        fullWidth
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ justifyContent: 'flex-start', gap: 1, textTransform: 'none' }}
      >
        <Shape ar={orient(cur.r, isCurLandscape)} box={SHAPE_BTN_PX} />
        {ratioLabel(cur, isCurLandscape)}
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Pop role="listbox">
          {GROUPS.map((g) => (
            <section key={g.label}>
              <Typography variant="caption" color="text.secondary">
                {g.label}
              </Typography>
              <Grid>
                {g.ratios.map((r) => {
                  const isActive =
                    r.id === cur.id &&
                    (isSquare(r) || g.isLandscape === isCurLandscape)
                  return (
                    <Opt
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      title={ratioLabel(r, g.isLandscape)}
                      onClick={() => {
                        setAnchor(null)
                        onChange({
                          ratioId: r.id,
                          isLandscape: g.isLandscape && !isSquare(r),
                        })
                      }}
                    >
                      <Shape
                        ar={orient(r.r, g.isLandscape)}
                        box={SHAPE_OPT_PX}
                      />
                      <span>{ratioShort(r, g.isLandscape)}</span>
                    </Opt>
                  )
                })}
              </Grid>
            </section>
          ))}
        </Pop>
      </Popover>
    </>
  )
}

const ShapeBox = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  i {
    display: block;
    background: #7aa2f7;
    border-radius: 2px;
    min-width: 2px;
    min-height: 2px;
  }
`

const Pop = styled.div`
  padding: 8px;
  display: grid;
  gap: 8px;
  width: 280px;
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 2px;
`

const Opt = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 2px;
  font: inherit;
  font-size: 11px;
  color: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  &:hover {
    background: rgba(127, 127, 127, 0.15);
  }
  &[aria-selected='true'] {
    border-color: #7aa2f7;
  }
  &:focus-visible {
    outline: 2px solid #7aa2f7;
    outline-offset: 1px;
  }
`

export default RatioPicker

import { Slider } from '@mui/material'
import { useEffect, useState } from 'react'
import styled from 'styled-components'

type Props = {
  label: string
  value: number
  min: number
  max: number
  step: number
  /** 数値欄の小数桁 */
  digits: number
  onChange: (v: number) => void
  /** スライダー位置 ⇔ 値 の変換 (ズームの対数スライダー用) */
  toSlider?: (v: number) => number
  fromSlider?: (s: number) => number
  disabled?: boolean
}

const identity = (v: number) => v

/** スライダー + 数値欄。数値欄は打ち込み途中で値を確定させず、Enter / blur で反映する */
const SliderRow = ({
  label,
  value,
  min,
  max,
  step,
  digits,
  onChange,
  toSlider = identity,
  fromSlider = identity,
  disabled,
}: Props) => {
  const [draft, setDraft] = useState(value.toFixed(digits))
  useEffect(() => setDraft(value.toFixed(digits)), [value, digits])

  const commit = () => {
    const n = Number(draft)
    if (Number.isFinite(n) && draft.trim() !== '') onChange(n)
    else setDraft(value.toFixed(digits))
  }

  return (
    <Row>
      <span>{label}</span>
      <Slider
        size="small"
        min={min}
        max={max}
        step={step}
        value={toSlider(value)}
        disabled={disabled}
        onChange={(_, s) => onChange(fromSlider(s as number))}
        aria-label={label}
      />
      <input
        type="number"
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        aria-label={`${label} 数値`}
      />
    </Row>
  )
}

const Row = styled.div`
  display: grid;
  grid-template-columns: 44px 1fr 64px;
  gap: 10px;
  align-items: center;
  input {
    width: 100%;
    font: inherit;
    padding: 2px 4px;
    border: 1px solid rgba(127, 127, 127, 0.4);
    border-radius: 4px;
    background: transparent;
    color: inherit;
  }
`

export default SliderRow

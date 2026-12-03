import { Alert, Chip, Typography } from '@mui/material'
import styled from 'styled-components'

import { GROUP_LABELS, PRESETS, type PresetGroup } from './presets'

type Props = {
  presetId: string | null
  onLoad: (id: string) => void
}

const GROUPS = Object.keys(GROUP_LABELS) as PresetGroup[]

export const PresetPicker = ({ presetId, onLoad }: Props) => {
  const preset = PRESETS.find((p) => p.id === presetId)
  return (
    <Wrap>
      {GROUPS.map((group) => (
        <Group key={group}>
          <Typography variant="caption" color="text.secondary">
            {GROUP_LABELS[group]}
          </Typography>
          <Chips>
            {PRESETS.filter((p) => p.group === group).map((p) => (
              <Chip
                key={p.id}
                label={p.label}
                size="small"
                color={p.id === presetId ? 'primary' : 'default'}
                variant={p.id === presetId ? 'filled' : 'outlined'}
                onClick={() => onLoad(p.id)}
              />
            ))}
          </Chips>
        </Group>
      ))}
      <Alert severity="info" variant="outlined" icon={false}>
        {preset
          ? preset.note
          : '目を書き換えた自分のセット。上のデモを押すと戻せる'}
      </Alert>
    </Wrap>
  )
}

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`

const Group = styled.div`
  display: grid;
  grid-template-columns: 9.5em 1fr;
  align-items: center;
  gap: 8px;
  @media (max-width: 600px) {
    grid-template-columns: 1fr;
    gap: 2px;
  }
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`

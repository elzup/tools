import {
  Button,
  Collapse,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material'
import { faCamera, faCircleInfo } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useMemo, useState } from 'react'
import styled from 'styled-components'
import { evaluateTable } from '../../lib/pleccative/evaluate'
import { PRESETS, type PleccativePreset } from '../../lib/pleccative/presets'
import type { Grid, TableSize } from '../../lib/pleccative/types'
import { HelpNote } from './HelpNote'
import { MetricChips, MiniTable, OpenInEditorButton } from './shared'

const GroupTitle = styled(Typography)`
  margin-top: 18px !important;
  margin-bottom: 4px !important;
  font-weight: 700 !important;
`

const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  margin-top: 10px;
  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`

const Card = styled.article`
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
`

const CardTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
`

const CardBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
`

const GROUPS: readonly {
  size: TableSize
  title: string
  caption: string
}[] = [
  {
    size: 3,
    title: '3×3（記号: +, -, |）',
    caption:
      '{+, -} の実数乗法を固定した可換な表は 3^3 = 27 通り。位数2の元 - が生じるため群・準群は存在せず、結合的な表は 4 通りのみです。',
  },
  {
    size: 4,
    title: '4×4（記号: +, -, |, ~）',
    caption:
      '{+, -} の実数乗法を固定した可換な表は 4^7 = 16,384 通り。群 V4・C4、非結合準群、モノイドなどの代表例です。',
  },
]

const PresetCard = ({
  preset: p,
  onLoad,
}: {
  preset: PleccativePreset
  onLoad: (grid: Grid, size: TableSize) => void
}) => {
  const m = useMemo(() => evaluateTable(p.grid, p.size), [p.grid, p.size])
  const [showDesc, setShowDesc] = useState(false)
  return (
    <Card>
      <CardTop>
        <strong>{p.name}</strong>
        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
          <Tooltip title="説明">
            <IconButton
              size="small"
              aria-label={`${p.name} の説明`}
              aria-expanded={showDesc}
              onClick={() => setShowDesc((prev) => !prev)}
              style={{ padding: 4, color: showDesc ? '#0d47a1' : '#78909c' }}
            >
              <FontAwesomeIcon icon={faCircleInfo} style={{ fontSize: 13 }} />
            </IconButton>
          </Tooltip>
          <OpenInEditorButton onClick={() => onLoad(p.grid, p.size)} />
        </div>
      </CardTop>
      <CardBody>
        <MiniTable grid={p.grid} size={p.size} />
        <MetricChips metrics={m} />
      </CardBody>
      <Collapse in={showDesc} mountOnEnter unmountOnExit>
        <Typography variant="caption" color="text.secondary">
          {p.description}
        </Typography>
      </Collapse>
    </Card>
  )
}

export const SummarySection = ({
  onLoad,
  onOpenShare,
}: {
  onLoad: (grid: Grid, size: TableSize) => void
  onOpenShare: () => void
}) => {
  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <HelpNote label="Pleccative 数とは">
          <p style={{ margin: '0 0 6px' }}>
            Pleccative
            数は、正（+）・負（-）に加えて、正負どちらでもない記号（|,
            ~）を持つ数です。 掛け算は {'{+, -}'}
            の間では実数と同じ（+*+ = +, +*- = -, -*- = +）とし、| や ~
            が絡む積をどう定義するかを考えます。
          </p>
          <p style={{ margin: 0 }}>
            下の代表パターンを選ぶか、エディタで自由に埋めてみてください。
            カード右上のアイコンで説明の表示・エディタへの読み込みができます。
          </p>
        </HelpNote>
        <Button
          size="small"
          variant="outlined"
          startIcon={<FontAwesomeIcon icon={faCamera} />}
          onClick={onOpenShare}
        >
          共有用ビュー（スクショ）
        </Button>
      </div>

      {GROUPS.map((group) => (
        <section key={group.size}>
          <GroupTitle variant="subtitle1">{group.title}</GroupTitle>
          <HelpNote label="解説">{group.caption}</HelpNote>
          <CardGrid>
            {PRESETS.filter((p) => p.size === group.size).map((p) => (
              <PresetCard key={p.id} preset={p} onLoad={onLoad} />
            ))}
          </CardGrid>
        </section>
      ))}
    </>
  )
}

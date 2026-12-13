import {
  Button,
  Checkbox,
  FormControlLabel,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useState } from 'react'
import styled from 'styled-components'
import {
  DEFAULT_SPACE_FILTER,
  type SpaceFilter,
  getSpace4Pow7Overview,
  scan4Pow7,
} from '../../lib/pleccative/space4pow7'
import type { Grid, TableSize } from '../../lib/pleccative/types'
import { HelpNote } from './HelpNote'
import { MetricChips, MiniTable } from './shared'

const StatRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
`

const StatButton = styled.button`
  border: 1px solid #bbdefb;
  background: #f5faff;
  border-radius: 8px;
  padding: 8px 12px;
  cursor: pointer;
  text-align: left;
  font-size: 12px;
  color: #333;
  strong {
    display: block;
    font-size: 18px;
    color: #0d47a1;
  }
  &:hover {
    border-color: #1976d2;
  }
`

const HistRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: flex-end;
  margin: 8px 0 16px;
`

const HistBar = styled.button<{ $h: number; $active: boolean }>`
  border: 1px solid ${({ $active }) => ($active ? '#0d47a1' : '#90caf9')};
  background: ${({ $active }) => ($active ? '#1976d2' : '#e3f2fd')};
  color: ${({ $active }) => ($active ? '#fff' : '#0d47a1')};
  border-radius: 3px;
  width: 34px;
  height: ${({ $h }) => Math.max(24, $h)}px;
  font-size: 10px;
  cursor: pointer;
  padding: 2px;
`

const ResultGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
  margin-top: 12px;
`

const ResultCard = styled.button`
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 8px;
  background: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  &:hover {
    border-color: #1976d2;
  }
`

const FilterRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
`

export type SpaceFilterRequest = {
  filter: SpaceFilter
  nonce: number
}

export const SpaceExplorer = ({
  onLoad,
  filterRequest,
}: {
  onLoad: (grid: Grid, size: TableSize) => void
  filterRequest?: SpaceFilterRequest | null
}) => {
  const overview = useMemo(() => getSpace4Pow7Overview(), [])
  const [filter, setFilter] = useState<SpaceFilter>(DEFAULT_SPACE_FILTER)
  const [limit, setLimit] = useState(60)
  const result = useMemo(() => scan4Pow7(filter, limit), [filter, limit])
  const maxCount = Math.max(...overview.violationHistogram.map((h) => h.count))

  useEffect(() => {
    if (!filterRequest) return
    setFilter(filterRequest.filter)
    setLimit(60)
  }, [filterRequest])

  const patch = (p: Partial<SpaceFilter>) => {
    setFilter((prev) => ({ ...prev, ...p }))
    setLimit(60)
  }

  return (
    <div>
      <HelpNote label="全数評価の解説">
        可換な 4×4 表で {'{+, -}'} の実数乗法を固定した 4^7 = 16,384
        通りをすべて評価します。条件を変えると該当する表をその場で絞り込み、クリックでエディタに読み込めます。
      </HelpNote>

      <StatRow>
        <StatButton
          onClick={() =>
            patch({
              maxViolations: 0,
              kind: 'all',
              requireIdentity: false,
              requirePowerAssoc: false,
              requireQuasigroup: false,
            })
          }
        >
          <strong>{overview.associative}</strong>
          結合的（半群）
        </StatButton>
        <StatButton
          onClick={() =>
            patch({
              maxViolations: 0,
              kind: 'monoid',
              requireIdentity: false,
              requirePowerAssoc: false,
              requireQuasigroup: false,
            })
          }
        >
          <strong>{overview.monoid}</strong>
          モノイド（単位元あり）
        </StatButton>
        <StatButton
          onClick={() =>
            patch({
              maxViolations: 0,
              kind: 'group',
              requireIdentity: false,
              requirePowerAssoc: false,
              requireQuasigroup: false,
            })
          }
        >
          <strong>{overview.group}</strong>群（V4: {overview.v4} / C4:{' '}
          {overview.c4}）
        </StatButton>
        <StatButton
          onClick={() =>
            patch({
              maxViolations: 64,
              kind: 'all',
              requireIdentity: false,
              requirePowerAssoc: false,
              requireQuasigroup: true,
            })
          }
        >
          <strong>{overview.quasigroup}</strong>
          準群（うち非結合 {overview.nonAssocQuasigroup}）
        </StatButton>
        <StatButton
          onClick={() =>
            patch({
              maxViolations: 64,
              kind: 'all',
              requireIdentity: false,
              requirePowerAssoc: true,
              requireQuasigroup: false,
            })
          }
        >
          <strong>{overview.powerAssociative.toLocaleString()}</strong>
          冪結合的
        </StatButton>
      </StatRow>

      <Typography variant="subtitle2">
        結合律の違反トリプル数の分布（棒をクリックでその違反数以下に絞り込み）
      </Typography>
      <HistRow>
        {overview.violationHistogram.map((h) => (
          <HistBar
            key={h.violations}
            title={`違反 ${h.violations}: ${h.count} 通り`}
            $h={12 + (h.count / maxCount) * 36}
            $active={filter.maxViolations === h.violations}
            onClick={() => patch({ maxViolations: h.violations })}
          >
            {h.violations}
            <br />
            {h.count}
          </HistBar>
        ))}
      </HistRow>

      <FilterRow>
        <Typography variant="body2" style={{ minWidth: 170 }}>
          非結合違反 ≤ {filter.maxViolations} / 64
        </Typography>
        <Slider
          style={{ width: 180 }}
          size="small"
          min={0}
          max={42}
          step={2}
          value={filter.maxViolations}
          onChange={(_, v) => patch({ maxViolations: v as number })}
        />
        <ToggleButtonGroup
          size="small"
          exclusive
          value={filter.kind}
          onChange={(_, v) =>
            v !== null && patch({ kind: v as SpaceFilter['kind'] })
          }
        >
          <ToggleButton value="all">すべて</ToggleButton>
          <ToggleButton value="semigroup">半群</ToggleButton>
          <ToggleButton value="monoid">モノイド</ToggleButton>
          <ToggleButton value="group">群</ToggleButton>
        </ToggleButtonGroup>
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={filter.requirePowerAssoc}
              onChange={(e) => patch({ requirePowerAssoc: e.target.checked })}
            />
          }
          label="冪結合"
        />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={filter.requireQuasigroup}
              onChange={(e) => patch({ requireQuasigroup: e.target.checked })}
            />
          }
          label="準群"
        />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={filter.requireAllSyms}
              onChange={(e) => patch({ requireAllSyms: e.target.checked })}
            />
          }
          label="| を含む"
        />
      </FilterRow>

      <Typography variant="body2" mt={1}>
        <strong>{result.matchedCount.toLocaleString()}</strong> 通りが一致
        {result.matchedCount > result.entries.length &&
          `（先頭 ${result.entries.length} 件を表示）`}
      </Typography>

      <ResultGrid>
        {result.entries.map((entry) => (
          <ResultCard
            key={entry.code}
            onClick={() => onLoad(entry.grid, 4)}
            title="クリックでエディタに読み込む"
          >
            <Typography variant="caption" color="text.secondary">
              #{entry.code}
            </Typography>
            <MiniTable grid={entry.grid} size={4} />
            <MetricChips metrics={entry.metrics} />
          </ResultCard>
        ))}
      </ResultGrid>
      {result.matchedCount > limit && (
        <Button
          style={{ marginTop: 12 }}
          variant="outlined"
          size="small"
          onClick={() => setLimit((l) => l + 120)}
        >
          さらに表示（残り {(result.matchedCount - limit).toLocaleString()} 件）
        </Button>
      )}
    </div>
  )
}

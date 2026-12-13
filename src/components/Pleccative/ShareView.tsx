import {
  Button,
  Checkbox,
  FormControlLabel,
  Modal,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { faCopy, faXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { useMemo, useState } from 'react'
import styled from 'styled-components'
import { evaluateTable, summarizeMetrics } from '../../lib/pleccative/evaluate'
import { encodeInSpace } from '../../lib/pleccative/flow'
import { getFlowNodes } from '../../lib/pleccative/flowNodes'
import { SYMS_BY_SIZE } from '../../lib/pleccative/grid'
import { PRESETS } from '../../lib/pleccative/presets'
import { getSpace4Pow7Entries } from '../../lib/pleccative/space4pow7'
import {
  type ShareListItem,
  formatShareListText,
} from '../../lib/pleccative/storage'
import type {
  Grid,
  SavedTable,
  TableMetrics,
  TableSize,
} from '../../lib/pleccative/types'
import { FlowDiagram } from './FlowDiagram'
import { MetricChips, MiniTable } from './shared'

type ShareSource = 'presets' | 'notable' | 'saved'

const NOTABLE_IDS = new Set([
  'c3',
  's3-zero-monoid',
  'v4',
  'c4',
  'quasigroup-swap',
  'quasigroup-idem',
  'c2xu1',
  'zero-monoid',
])

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1500;
  background: rgba(15, 23, 42, 0.6);
  overflow-y: auto;
`

const Toolbar = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 10px 16px;
  background: #ffffff;
  border-bottom: 1px solid #dbe2ea;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
`

const Sheet = styled.div`
  max-width: 980px;
  margin: 24px auto 48px;
  padding: 28px 30px 24px;
  background: linear-gradient(180deg, #f8faff 0%, #ffffff 180px);
  border: 1px solid #e2e8f0;
  border-top: 4px solid #1565c0;
  border-radius: 14px;
  box-shadow: 0 16px 48px rgba(15, 23, 42, 0.22);
  color: #1c2530;
  @media (max-width: 640px) {
    margin: 0;
    border-radius: 0;
    padding: 18px 14px;
  }
`

const SheetHeader = styled.header`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid #e3eaf2;
`

const TitleGroup = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
`

const CountBadge = styled.span`
  font-size: 12px;
  font-weight: 700;
  color: #0d47a1;
  background: #e3f2fd;
  border: 1px solid #bbdefb;
  border-radius: 999px;
  padding: 3px 10px;
  white-space: nowrap;
`

const GroupHeading = styled.h2`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 12px;
  font-size: 14px;
  font-weight: 700;
  color: #0d47a1;
  border-bottom: 1px solid #dbe7f5;
  padding-bottom: 6px;
`

const GroupCount = styled.span`
  font-size: 11.5px;
  font-weight: 600;
  color: #546e7a;
  background: #eceff1;
  border-radius: 4px;
  padding: 1px 7px;
`

const CardGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(204px, 1fr));
  gap: 12px;
  @media (max-width: 640px) {
    grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
    gap: 10px;
  }
`

const ShareCard = styled.article`
  border: 1px solid #dde5ee;
  border-radius: 10px;
  padding: 12px 12px 11px;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  break-inside: avoid;
  display: flex;
  flex-direction: column;
  gap: 9px;
`

const CardTitleRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  min-height: 20px;
`

const TableCenter = styled.div`
  display: flex;
  justify-content: center;
  padding: 2px 0;
`

const CodeTag = styled.code`
  flex-shrink: 0;
  font-size: 10.5px;
  font-weight: 600;
  color: #607d8b;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  padding: 1px 5px;
`

type DisplayItem = ShareListItem & {
  id: string
  code: number | null
  metrics: TableMetrics
}

const toDisplayItem = (
  id: string,
  name: string,
  size: TableSize,
  grid: Grid,
  note?: string
): DisplayItem => {
  const metrics = evaluateTable(grid, size)
  return {
    id,
    name,
    code: encodeInSpace(size, grid),
    size,
    grid,
    summary: summarizeMetrics(metrics),
    metrics,
    ...(note ? { note } : {}),
  }
}

const ShareCardView = ({ item }: { item: DisplayItem }) => (
  <ShareCard>
    <CardTitleRow>
      <strong style={{ fontSize: 13, lineHeight: 1.35 }}>{item.name}</strong>
      {item.code !== null && <CodeTag>#{item.code}</CodeTag>}
    </CardTitleRow>
    <TableCenter>
      <MiniTable grid={item.grid} size={item.size} large />
    </TableCenter>
    <MetricChips metrics={item.metrics} />
  </ShareCard>
)

const ShareToolbar = ({
  source,
  savedCount,
  showFlow,
  notice,
  onSourceChange,
  onToggleFlow,
  onCopy,
  onClose,
}: {
  source: ShareSource
  savedCount: number
  showFlow: boolean
  notice: string
  onSourceChange: (source: ShareSource) => void
  onToggleFlow: (checked: boolean) => void
  onCopy: () => void
  onClose: () => void
}) => (
  <Toolbar>
    <ToggleButtonGroup
      size="small"
      exclusive
      value={source}
      onChange={(_, v: ShareSource | null) => v !== null && onSourceChange(v)}
    >
      <ToggleButton value="presets">代表パターン</ToggleButton>
      <ToggleButton value="notable">厳選</ToggleButton>
      <ToggleButton value="saved">保存した表（{savedCount}）</ToggleButton>
    </ToggleButtonGroup>
    <FormControlLabel
      control={
        <Checkbox
          size="small"
          checked={showFlow}
          onChange={(e) => onToggleFlow(e.target.checked)}
        />
      }
      label="フロー図"
    />
    <Button
      size="small"
      variant="outlined"
      startIcon={<FontAwesomeIcon icon={faCopy} />}
      onClick={onCopy}
    >
      テキストをコピー
    </Button>
    {notice && (
      <Typography variant="caption" color="primary">
        {notice}
      </Typography>
    )}
    <Button
      size="small"
      variant="contained"
      style={{ marginLeft: 'auto' }}
      startIcon={<FontAwesomeIcon icon={faXmark} />}
      onClick={onClose}
    >
      閉じる (Esc)
    </Button>
  </Toolbar>
)

export const ShareView = ({
  open,
  savedTables,
  onClose,
}: {
  open: boolean
  savedTables: readonly SavedTable[]
  onClose: () => void
}) => {
  const [source, setSource] = useState<ShareSource>('presets')
  const [showFlow, setShowFlow] = useState(true)
  const [notice, setNotice] = useState('')

  const flowNodes = useMemo(
    () =>
      getFlowNodes(getSpace4Pow7Entries(), evaluateTable(PRESETS[0].grid, 4)),
    []
  )

  const items = useMemo<readonly DisplayItem[]>(() => {
    if (source === 'saved') {
      return savedTables.map((t) =>
        toDisplayItem(t.id, t.name, t.size, t.grid, t.note)
      )
    }
    const presets =
      source === 'notable'
        ? PRESETS.filter((p) => NOTABLE_IDS.has(p.id))
        : PRESETS
    return presets.map((p) =>
      toDisplayItem(p.id, `${p.size}×${p.size} ${p.name}`, p.size, p.grid)
    )
  }, [source, savedTables])

  const copyText = async () => {
    try {
      const textItems = items.map((it) => ({
        ...it,
        name: it.code !== null ? `${it.name} #${it.code}` : it.name,
      }))
      await navigator.clipboard.writeText(formatShareListText(textItems))
      setNotice('共有テキストをコピーしました')
    } catch {
      setNotice('コピーに失敗しました')
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <Overlay role="dialog" aria-modal="true" aria-label="共有用ビュー">
        <ShareToolbar
          source={source}
          savedCount={savedTables.length}
          showFlow={showFlow}
          notice={notice}
          onSourceChange={setSource}
          onToggleFlow={setShowFlow}
          onCopy={copyText}
          onClose={onClose}
        />

        <Sheet>
          <SheetHeader>
            <TitleGroup>
              <Typography variant="h5" fontWeight={700} fontSize={20}>
                Pleccative 数 — 掛け算表パターン集
              </Typography>
              <CountBadge>全 {items.length} パターン</CountBadge>
            </TitleGroup>
            <Typography variant="caption" color="text.secondary">
              Pleccative 数 掛け算表エディタ（tools /pleccative）
            </Typography>
          </SheetHeader>

          {showFlow && (
            <section>
              <GroupHeading>
                4×4（4^7 = 16,384 通り）の構造フロー図
              </GroupHeading>
              <FlowDiagram nodes={flowNodes} size={4} hasCurrent={false} />
            </section>
          )}

          {items.length === 0 ? (
            <Typography variant="body2" color="text.secondary" mt={3}>
              まだ保存された表がありません。エディタで表を保存してから開いてください。
            </Typography>
          ) : (
            ([3, 4] as const).map((size) => {
              const group = items.filter((it) => it.size === size)
              if (group.length === 0) return null
              return (
                <section key={size}>
                  <GroupHeading>
                    {size}×{size}（記号: {SYMS_BY_SIZE[size].join(', ')}）
                    <GroupCount>{group.length} 件</GroupCount>
                  </GroupHeading>
                  <CardGrid>
                    {group.map((it) => (
                      <ShareCardView key={it.id} item={it} />
                    ))}
                  </CardGrid>
                </section>
              )
            })
          )}
        </Sheet>
      </Overlay>
    </Modal>
  )
}

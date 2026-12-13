import { Button, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import styled from 'styled-components'
import { analyzeTransitions } from '../../lib/pleccative/flow'
import type { FlowNodeId } from '../../lib/pleccative/flowNodes'
import type { SpaceFilter } from '../../lib/pleccative/space4pow7'
import { FlowDiagram } from './FlowDiagram'
import { HelpNote } from './HelpNote'
import { MetricChips, MiniTable, OpenInEditorButton } from './shared'
import { TransitionPanel } from './TransitionPanel'
import type { PleccativeEditor } from './usePleccativeEditor'

const DetailCard = styled.div`
  margin-top: 12px;
  padding: 12px 14px;
  border: 1px solid #bbdefb;
  border-radius: 10px;
  background: #fbfdff;
`

const DetailHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
`

const ExampleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
  margin-top: 10px;
`

const ExampleCard = styled.div`
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 8px;
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
`

export const FlowSection = ({
  editor,
  onApplyFilter,
}: {
  editor: PleccativeEditor
  onApplyFilter: (filter: SpaceFilter) => void
}) => {
  const analysis = useMemo(
    () => analyzeTransitions(editor.grid, editor.size),
    [editor.grid, editor.size]
  )
  const [selectedId, setSelectedId] = useState<FlowNodeId>('all')
  const selectedNode =
    analysis.nodes.find((n) => n.id === selectedId) ?? analysis.nodes[0]
  const selectedFilter = selectedNode.filter

  return (
    <div>
      <HelpNote label="フロー図の見方">
        <p style={{ margin: '0 0 6px' }}>
          対角線対称（可換）で {'{+, -}'} の実数乗法を固定した {editor.size}×
          {editor.size} の空間（3×3 なら 3^3 = 27 通り、4×4 なら 4^7 = 16,384
          通り）が、どの条件で絞り込まれていくかを示します。
        </p>
        <p style={{ margin: 0 }}>
          実線矢印 = 条件による絞り込み・分割、破線矢印 =
          条件の交差（結合的な準群は群、半群 ∩ 単位元あり =
          モノイド）。緑色のノードが編集中の表の現在地です。ノードをクリックすると定義と例を確認できます。
        </p>
      </HelpNote>

      <FlowDiagram
        nodes={analysis.nodes}
        size={editor.size}
        hasCurrent={analysis.code !== null}
        selectedId={selectedNode.id}
        onSelect={setSelectedId}
      />

      <DetailCard>
        <DetailHeader>
          <Typography variant="subtitle1">
            <strong>{selectedNode.label}</strong> —{' '}
            {selectedNode.count.toLocaleString()} 通り
          </Typography>
          {editor.size === 4 && selectedFilter && (
            <Button
              size="small"
              variant="outlined"
              onClick={() => onApplyFilter(selectedFilter)}
            >
              下のエクスプローラでこの条件を見る ↓
            </Button>
          )}
        </DetailHeader>
        <Typography variant="body2" color="text.secondary">
          {selectedNode.description}
        </Typography>
        {selectedNode.examples.length === 0 ? (
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            mt={1}
          >
            このサイズでは該当する表はありません。
          </Typography>
        ) : (
          <ExampleGrid>
            {selectedNode.examples.map((entry) => (
              <ExampleCard key={entry.code}>
                <Typography variant="caption" color="text.secondary">
                  #{entry.code}
                </Typography>
                <MiniTable grid={entry.grid} size={editor.size} />
                <MetricChips metrics={entry.metrics} />
                <OpenInEditorButton
                  onClick={() => editor.loadTable(entry.grid, editor.size)}
                />
              </ExampleCard>
            ))}
          </ExampleGrid>
        )}
      </DetailCard>

      <TransitionPanel
        analysis={analysis}
        onApply={(move) => editor.editSpaceCell(move.row, move.col, move.to)}
      />
    </div>
  )
}

import { Button, Typography } from '@mui/material'
import styled from 'styled-components'
import type {
  CellMove,
  RouteOption,
  TransitionAnalysis,
} from '../../lib/pleccative/flow'
import { MetricChips } from './shared'

const InfoBox = styled.div`
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
`

const SectionLabel = styled(Typography)`
  margin-top: 16px !important;
  margin-bottom: 6px !important;
  font-weight: 700 !important;
`

const RouteRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  margin-bottom: 6px;
  background: #fff;
`

const RouteKind = styled.span`
  min-width: 110px;
  font-weight: 700;
  font-size: 13px;
  color: #0d47a1;
`

const RouteBody = styled.div`
  flex: 1;
  min-width: 240px;
  font-size: 12.5px;
`

const StepsFlow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 4px;
  font-family: monospace;
  font-size: 11.5px;
`

const StepPill = styled.span`
  background: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 1px 5px;
`

const TargetPill = styled.span`
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
  color: #1b5e20;
  border-radius: 4px;
  padding: 1px 6px;
  font-weight: 700;
`

const MoveGroup = styled.div`
  margin-bottom: 8px;
`

const MoveList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
`

const MoveButton = styled.button<{ $tone: 'good' | 'gain' | 'muted' }>`
  border: 1px solid
    ${({ $tone }) =>
      $tone === 'good' ? '#a5d6a7' : $tone === 'gain' ? '#90caf9' : '#ddd'};
  background: ${({ $tone }) =>
    $tone === 'good' ? '#f1f8e9' : $tone === 'gain' ? '#f5faff' : '#fafafa'};
  color: #212121;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11.5px;
  font-family: monospace;
  cursor: pointer;
  &:hover {
    border-color: #1976d2;
    background: #e3f2fd;
  }
`

const DeltaBadge = styled.span<{ $bad?: boolean }>`
  margin-left: 4px;
  font-weight: 700;
  color: ${({ $bad }) => ($bad ? '#c62828' : '#2e7d32')};
`

const MoveChip = ({
  move,
  tone,
  onApply,
}: {
  move: CellMove
  tone: 'good' | 'gain' | 'muted'
  onApply: (move: CellMove) => void
}) => (
  <MoveButton
    type="button"
    $tone={tone}
    title="クリックでこの1セル変更をエディタに適用"
    onClick={() => onApply(move)}
  >
    {move.cellLabel}: {move.from}→{move.to}
    {move.deltaViolations !== 0 && (
      <DeltaBadge $bad={move.deltaViolations > 0}>
        違反{move.deltaViolations > 0 ? '+' : ''}
        {move.deltaViolations}
      </DeltaBadge>
    )}
    {move.gained.length > 0 && (
      <DeltaBadge>+{move.gained.join(',+')}</DeltaBadge>
    )}
    {move.lost.length > 0 && (
      <DeltaBadge $bad>-{move.lost.join(',-')}</DeltaBadge>
    )}
  </MoveButton>
)

const RouteItem = ({
  route,
  currentCode,
  onApply,
}: {
  route: RouteOption
  currentCode: number
  onApply: (move: CellMove) => void
}) => (
  <RouteRow>
    <RouteKind>{route.label}</RouteKind>
    <RouteBody>
      {!route.possible ? (
        <>
          <strong>この空間には存在しない</strong>
          <Typography variant="caption" display="block" color="text.secondary">
            {route.impossibleReason}
          </Typography>
        </>
      ) : route.reached ? (
        <TargetPill>✓ 到達済み（{route.targetLabel}）</TargetPill>
      ) : (
        <>
          <div>
            あと <strong>{route.distance}</strong> ステップ →{' '}
            <strong>{route.targetLabel}</strong>
          </div>
          <StepsFlow>
            <span>#{currentCode}</span>
            {route.steps.map((step) => (
              <span key={step.code}>
                →{' '}
                <StepPill>
                  {step.move.cellLabel}: {step.move.from}→{step.move.to}（違反
                  {step.move.metrics.assocViolations}）
                </StepPill>
              </span>
            ))}
            <span>→</span>
            <TargetPill>{route.targetLabel}</TargetPill>
          </StepsFlow>
        </>
      )}
    </RouteBody>
    {route.possible && !route.reached && route.steps.length > 0 && (
      <Button
        size="small"
        variant="outlined"
        onClick={() => onApply(route.steps[0].move)}
      >
        この方向へ1歩進める
      </Button>
    )}
  </RouteRow>
)

export const TransitionPanel = ({
  analysis,
  onApply,
}: {
  analysis: TransitionAnalysis
  onApply: (move: CellMove) => void
}) => {
  if (analysis.code === null) {
    return (
      <InfoBox>
        <Typography variant="body2">
          <strong>編集中の表は絞り込み空間の対象外です</strong>（
          {analysis.outsideReason}）。
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          mt={0.5}
        >
          対角線対称（可換）で {'{+, -}'}{' '}
          の実数乗法を保った表にすると、1セル変更で行ける方向と各構造への最短ルートを表示します。上のフロー図では現在の表の性質を緑色で示しています。
        </Typography>
        <div style={{ marginTop: 8 }}>
          <MetricChips metrics={analysis.currentMetrics} />
        </div>
      </InfoBox>
    )
  }

  const improving = analysis.moves
    .filter((m) => m.deltaViolations < 0)
    .sort((a, b) => a.deltaViolations - b.deltaViolations)
  const improvingCodes = new Set(improving.map((m) => m.nextCode))
  const gaining = analysis.moves.filter(
    (m) => m.gained.length > 0 && !improvingCodes.has(m.nextCode)
  )
  const neutral = analysis.moves.filter(
    (m) => m.deltaViolations === 0 && m.gained.length === 0
  )
  const worsening = analysis.moves.filter(
    (m) => m.deltaViolations > 0 && m.gained.length === 0
  )

  return (
    <div>
      <SectionLabel variant="subtitle1">
        編集中の表 #{analysis.code} の構造変化（セルを1つ編集した場合）
      </SectionLabel>
      <MetricChips metrics={analysis.currentMetrics} />

      <SectionLabel variant="subtitle2">
        目標構造への最短ルート（変更が必要な自由セルの数）
      </SectionLabel>
      {analysis.routes.map((route) => (
        <RouteItem
          key={route.kind}
          route={route}
          currentCode={analysis.code as number}
          onApply={onApply}
        />
      ))}

      <SectionLabel variant="subtitle2">
        1セル変更で行ける方向（全 {analysis.moves.length} 手・クリックで適用）
      </SectionLabel>
      <MoveGroup>
        <Typography variant="body2" fontWeight={700} color="success.main">
          結合律に近づく手（{improving.length}）
        </Typography>
        <MoveList>
          {improving.length === 0 && (
            <Typography variant="caption" color="text.secondary">
              これ以上1セルでは結合律違反を減らせません（局所最適）。
            </Typography>
          )}
          {improving.map((m) => (
            <MoveChip key={m.nextCode} move={m} tone="good" onApply={onApply} />
          ))}
        </MoveList>
      </MoveGroup>

      {gaining.length > 0 && (
        <MoveGroup>
          <Typography variant="body2" fontWeight={700} color="primary.main">
            新しい性質を獲得する手（{gaining.length}）
          </Typography>
          <MoveList>
            {gaining.map((m) => (
              <MoveChip
                key={m.nextCode}
                move={m}
                tone="gain"
                onApply={onApply}
              />
            ))}
          </MoveList>
        </MoveGroup>
      )}

      <details>
        <summary
          style={{ cursor: 'pointer', fontSize: 12.5, color: '#616161' }}
        >
          違反が変わらない手（{neutral.length}）・増える手（
          {worsening.length}）を表示
        </summary>
        <MoveGroup style={{ marginTop: 8 }}>
          <MoveList>
            {[...neutral, ...worsening].map((m) => (
              <MoveChip
                key={m.nextCode}
                move={m}
                tone="muted"
                onApply={onApply}
              />
            ))}
          </MoveList>
        </MoveGroup>
      </details>
    </div>
  )
}

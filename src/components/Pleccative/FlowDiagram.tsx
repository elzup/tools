import styled from 'styled-components'
import type { FlowNodeId, FlowNodeStats } from '../../lib/pleccative/flowNodes'
import type { TableSize } from '../../lib/pleccative/types'

type BoxPos = { x: number; y: number; w: number; h: number }

const BOX_W = 144
const COL_X = [12, 188, 372, 556, 736] as const

const BOX_POS: Record<FlowNodeId, BoxPos> = {
  all: { x: COL_X[0], y: 164, w: 136, h: 64 },
  powerAssoc: { x: COL_X[1], y: 24, w: BOX_W, h: 64 },
  quasigroup: { x: COL_X[1], y: 164, w: BOX_W, h: 64 },
  notPowerAssoc: { x: COL_X[1], y: 308, w: BOX_W, h: 60 },
  associative: { x: COL_X[2], y: 24, w: BOX_W, h: 64 },
  hasIdentity: { x: COL_X[2], y: 116, w: BOX_W, h: 60 },
  nonAssocQuasigroup: { x: COL_X[2], y: 212, w: BOX_W, h: 64 },
  monoid: { x: COL_X[3], y: 24, w: BOX_W, h: 64 },
  semigroupNoId: { x: COL_X[3], y: 116, w: BOX_W, h: 60 },
  monoidNotGroup: { x: COL_X[3], y: 212, w: BOX_W, h: 60 },
  group: { x: COL_X[4], y: 24, w: 132, h: 64 },
  v4: { x: COL_X[4], y: 116, w: 132, h: 60 },
  c4: { x: COL_X[4], y: 196, w: 132, h: 60 },
}

const VIEW_W = 880
const VIEW_H = 388

const DiagramWrap = styled.div`
  margin-top: 8px;
  border: 1px solid #e0e0e0;
  border-radius: 12px;
  background: #fafbfc;
  padding: 8px;
  overflow-x: auto;
`

const Stage = styled.div`
  position: relative;
  min-width: 720px;
`

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: auto;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP',
    sans-serif;
  pointer-events: none;
`

const NodeButton = styled.button<{ $pos: BoxPos }>`
  position: absolute;
  left: ${({ $pos }) => ($pos.x / VIEW_W) * 100}%;
  top: ${({ $pos }) => ($pos.y / VIEW_H) * 100}%;
  width: ${({ $pos }) => ($pos.w / VIEW_W) * 100}%;
  height: ${({ $pos }) => ($pos.h / VIEW_H) * 100}%;
  background: transparent;
  border: none;
  border-radius: 10px;
  padding: 0;
  cursor: pointer;
  &:focus-visible {
    outline: 2.5px solid #1976d2;
    outline-offset: 1px;
  }
`

type Edge = {
  d: string
  dashed?: boolean
  label?: string
  labelX?: number
  labelY?: number
}

const EDGES: readonly Edge[] = [
  { d: 'M 148 180 C 168 180, 168 56, 188 56' },
  { d: 'M 148 196 L 188 196' },
  { d: 'M 148 212 C 168 212, 168 338, 188 338' },
  {
    d: 'M 332 56 L 372 56',
    label: '包含',
    labelX: 352,
    labelY: 46,
  },
  { d: 'M 516 56 L 556 56' },
  { d: 'M 516 72 C 538 72, 536 146, 556 146' },
  {
    d: 'M 516 138 C 538 138, 536 64, 556 64',
    dashed: true,
    label: '交差',
    labelX: 536,
    labelY: 98,
  },
  { d: 'M 332 204 C 352 204, 352 244, 372 244' },
  {
    d: 'M 332 180 C 352 180, 352 96, 388 88',
    dashed: true,
    label: '結合的2=群',
    labelX: 348,
    labelY: 128,
  },
  { d: 'M 700 44 L 736 44' },
  { d: 'M 556 72 L 544 72 L 544 242 L 556 242' },
  { d: 'M 736 72 L 726 72 L 726 146 L 736 146' },
  { d: 'M 726 146 L 726 226 L 736 226' },
]

type FlowDiagramProps = {
  nodes: readonly FlowNodeStats[]
  size: TableSize
  hasCurrent: boolean
  selectedId?: FlowNodeId
  onSelect?: (id: FlowNodeId) => void
}

const NodeBox = ({
  node,
  size,
  hasCurrent,
  selected,
}: {
  node: FlowNodeStats
  size: TableSize
  hasCurrent: boolean
  selected: boolean
}) => {
  const pos = BOX_POS[node.id]
  const isEmpty = node.count === 0
  const highlight = hasCurrent && node.matchesCurrent
  const fill = selected ? '#e3f2fd' : highlight ? '#e8f5e9' : '#ffffff'
  const stroke = selected ? '#0d47a1' : highlight ? '#2e7d32' : '#bdbdbd'
  const cx = pos.x + pos.w / 2
  const label =
    size === 3 && node.id === 'group'
      ? '群（C3 など）'
      : node.id === 'all'
        ? `全 ${node.count.toLocaleString()} 通り`
        : node.label

  return (
    <g>
      <rect
        x={pos.x}
        y={pos.y}
        width={pos.w}
        height={pos.h}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={selected || highlight ? 2.2 : 1.1}
        strokeDasharray={isEmpty ? '4 3' : undefined}
      />
      {highlight && (
        <text
          x={pos.x + pos.w - 8}
          y={pos.y + 13}
          textAnchor="end"
          fontSize={9.5}
          fontWeight={700}
          fill="#2e7d32"
        >
          ● 編集中
        </text>
      )}
      <text
        x={cx}
        y={pos.y + (isEmpty ? pos.h / 2 - 4 : 24)}
        textAnchor="middle"
        fontSize={node.id === 'all' ? 13 : 12}
        fontWeight={700}
        fill={isEmpty ? '#9e9e9e' : '#212121'}
      >
        {label}
      </text>
      <text
        x={cx}
        y={pos.y + (isEmpty ? pos.h / 2 + 14 : 46)}
        textAnchor="middle"
        fontSize={13.5}
        fontWeight={700}
        fill={isEmpty ? '#9e9e9e' : highlight ? '#1b5e20' : '#0d47a1'}
      >
        {isEmpty &&
        size === 3 &&
        (node.id === 'group' || node.id === 'quasigroup')
          ? '存在しない (0)'
          : `${node.count.toLocaleString()} 通り`}
      </text>
    </g>
  )
}

export const FlowDiagram = ({
  nodes,
  size,
  hasCurrent,
  selectedId,
  onSelect,
}: FlowDiagramProps) => {
  return (
    <DiagramWrap>
      <Stage>
        <Svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          role="img"
          aria-label="代数構造の絞り込みフロー図"
        >
          <defs>
            <marker
              id="pleccative-arrow"
              viewBox="0 0 10 10"
              refX={8}
              refY={5}
              markerWidth={6}
              markerHeight={6}
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#757575" />
            </marker>
          </defs>
          {EDGES.map((e) => (
            <g key={e.d}>
              <path
                d={e.d}
                fill="none"
                stroke="#9e9e9e"
                strokeWidth={1.4}
                strokeDasharray={e.dashed ? '4 3' : undefined}
                markerEnd="url(#pleccative-arrow)"
              />
              {e.label && (
                <text
                  x={e.labelX}
                  y={e.labelY}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill="#616161"
                  style={{
                    paintOrder: 'stroke',
                    stroke: '#fafbfc',
                    strokeWidth: 3,
                  }}
                >
                  {e.label}
                </text>
              )}
            </g>
          ))}
          {nodes.map((node) => (
            <NodeBox
              key={node.id}
              node={node}
              size={size}
              hasCurrent={hasCurrent}
              selected={node.id === selectedId}
            />
          ))}
        </Svg>
        {onSelect &&
          nodes.map((node) => (
            <NodeButton
              key={node.id}
              type="button"
              $pos={BOX_POS[node.id]}
              aria-label={`${node.label}: ${node.count}通り`}
              aria-pressed={node.id === selectedId}
              onClick={() => onSelect(node.id)}
            />
          ))}
      </Stage>
    </DiagramWrap>
  )
}

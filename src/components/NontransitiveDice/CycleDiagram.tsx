import { useTheme } from '@mui/material'

import { DIE_NAMES, type Duel, type Edge, beats, fraction } from './dice'

type Props = {
  matrix: Duel[][]
  cycle: Edge[] | null
  colors: readonly string[]
}

const SIZE = 300
const CENTER = SIZE / 2
const RING = 105
const NODE_R = 24
const HEAD = 10

type Pt = { x: number; y: number }

// すくみの順に円周へ並べると、すくみの矢印が外周、残りが対角線になる
const layout = (n: number, cycle: Edge[] | null): Pt[] => {
  const order = cycle ? cycle.map((e) => e.from) : [...Array(n).keys()]
  const slot = order.reduce<number[]>(
    (acc, die, i) => acc.map((v, j) => (j === die ? i : v)),
    Array(n).fill(0)
  )
  return slot.map((s) => {
    const t = -Math.PI / 2 + (2 * Math.PI * s) / n
    return { x: CENTER + RING * Math.cos(t), y: CENTER + RING * Math.sin(t) }
  })
}

const Arrow = (p: {
  from: Pt
  to: Pt
  color: string
  width: number
  dashed?: boolean
  label?: string
  labelColor: string
}) => {
  const dx = p.to.x - p.from.x
  const dy = p.to.y - p.from.y
  const len = Math.hypot(dx, dy)
  const ux = dx / len
  const uy = dy / len
  const start = { x: p.from.x + ux * NODE_R, y: p.from.y + uy * NODE_R }
  const tip = { x: p.to.x - ux * NODE_R, y: p.to.y - uy * NODE_R }
  const base = { x: tip.x - ux * HEAD, y: tip.y - uy * HEAD }
  const head = [
    tip,
    { x: base.x - uy * HEAD * 0.5, y: base.y + ux * HEAD * 0.5 },
    { x: base.x + uy * HEAD * 0.5, y: base.y - ux * HEAD * 0.5 },
  ]
  const mid = {
    x: (start.x + tip.x) / 2 - uy * 14,
    y: (start.y + tip.y) / 2 + ux * 14,
  }
  return (
    <g>
      <line
        x1={start.x}
        y1={start.y}
        x2={base.x}
        y2={base.y}
        stroke={p.color}
        strokeWidth={p.width}
        strokeDasharray={p.dashed ? '4 4' : undefined}
      />
      <polygon
        points={head.map((q) => `${q.x},${q.y}`).join(' ')}
        fill={p.color}
      />
      {p.label && (
        <text
          x={mid.x}
          y={mid.y}
          fill={p.labelColor}
          fontSize={13}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {p.label}
        </text>
      )}
    </g>
  )
}

export const CycleDiagram = ({ matrix, cycle, colors }: Props) => {
  const { palette } = useTheme()
  const n = matrix.length
  const pts = layout(n, cycle)
  const isCycleEdge = (i: number, j: number) =>
    cycle?.some((e) => e.from === i && e.to === j) ?? false
  const others = matrix.flatMap((row, i) =>
    row
      .map((d, j) => ({ i, j, d }))
      .filter(({ j, d }) => i !== j && beats(d) && !isCycleEdge(i, j))
  )

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      width="100%"
      style={{ maxWidth: SIZE }}
      role="img"
      aria-label="勝ち越しの矢印図"
    >
      {others.map(({ i, j, d }) => (
        <Arrow
          key={`${i}-${j}`}
          from={pts[i]}
          to={pts[j]}
          color={palette.text.disabled}
          width={1.5}
          dashed
          label={fraction(d.win, d.total)}
          labelColor={palette.text.secondary}
        />
      ))}
      {cycle?.map((e) => (
        <Arrow
          key={`${e.from}-${e.to}`}
          from={pts[e.from]}
          to={pts[e.to]}
          color={colors[e.from]}
          width={3}
          label={fraction(matrix[e.from][e.to].win, matrix[e.from][e.to].total)}
          labelColor={palette.text.primary}
        />
      ))}
      {pts.map((pt, i) => (
        <g key={DIE_NAMES[i]}>
          <circle cx={pt.x} cy={pt.y} r={NODE_R} fill={colors[i]} />
          <text
            x={pt.x}
            y={pt.y}
            fill="#fff"
            fontSize={18}
            fontWeight="bold"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {DIE_NAMES[i]}
          </text>
        </g>
      ))}
    </svg>
  )
}

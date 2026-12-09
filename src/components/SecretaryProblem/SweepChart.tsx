import { useTheme } from '@mui/material'
import type { CutoffStats } from './sim'

export type Series = {
  label: string
  color: string
  points: { x: number; y: number }[]
  isDashed?: boolean
}

type Props = {
  series: Series[]
  markerRatio: number
  yLabel: string
  yMin: number
  yMax: number
}

const WIDTH = 640
const HEIGHT = 300
const PAD = { top: 16, right: 16, bottom: 40, left: 52 }
const PLOT_W = WIDTH - PAD.left - PAD.right
const PLOT_H = HEIGHT - PAD.top - PAD.bottom
const X_TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1]
const Y_TICK_COUNT = 5

export const toSeriesPoints = (
  stats: CutoffStats[],
  pick: (stat: CutoffStats) => number
) => stats.map((stat) => ({ x: stat.ratio, y: pick(stat) }))

const formatPercent = (value: number) => `${Math.round(value * 100)}%`

export const SweepChart = ({
  series,
  markerRatio,
  yLabel,
  yMin,
  yMax,
}: Props) => {
  const theme = useTheme()
  const toX = (ratio: number) => PAD.left + ratio * PLOT_W
  const toY = (value: number) =>
    PAD.top + (1 - (value - yMin) / (yMax - yMin)) * PLOT_H
  const yTicks = Array.from(
    { length: Y_TICK_COUNT + 1 },
    (_, index) => yMin + ((yMax - yMin) * index) / Y_TICK_COUNT
  )
  const axisColor = theme.palette.text.secondary
  const gridColor = theme.palette.divider

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      role="img"
      aria-label={`見送り率ごとの${yLabel}`}
    >
      {yTicks.map((tick) => (
        <g key={`y${tick}`}>
          <line
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={toY(tick)}
            y2={toY(tick)}
            stroke={gridColor}
          />
          <text
            x={PAD.left - 6}
            y={toY(tick) + 4}
            textAnchor="end"
            fontSize={11}
            fill={axisColor}
          >
            {formatPercent(tick)}
          </text>
        </g>
      ))}
      {X_TICKS.map((tick) => (
        <text
          key={`x${tick}`}
          x={toX(tick)}
          y={HEIGHT - PAD.bottom + 16}
          textAnchor="middle"
          fontSize={11}
          fill={axisColor}
        >
          {formatPercent(tick)}
        </text>
      ))}
      <text
        x={PAD.left + PLOT_W / 2}
        y={HEIGHT - 6}
        textAnchor="middle"
        fontSize={12}
        fill={axisColor}
      >
        見送り率 r (最初の r·N 人は見るだけ)
      </text>
      <line
        x1={toX(1 / Math.E)}
        x2={toX(1 / Math.E)}
        y1={PAD.top}
        y2={PAD.top + PLOT_H}
        stroke={axisColor}
        strokeDasharray="2 4"
      />
      <text
        x={toX(1 / Math.E) + 4}
        y={PAD.top + 12}
        fontSize={11}
        fill={axisColor}
      >
        1/e
      </text>
      <line
        x1={toX(markerRatio)}
        x2={toX(markerRatio)}
        y1={PAD.top}
        y2={PAD.top + PLOT_H}
        stroke={theme.palette.warning.main}
        strokeWidth={1.5}
      />
      {series.map((line) => (
        <polyline
          key={line.label}
          fill="none"
          stroke={line.color}
          strokeWidth={2}
          strokeDasharray={line.isDashed ? '6 4' : undefined}
          points={line.points
            .map((point) => `${toX(point.x)},${toY(point.y)}`)
            .join(' ')}
        />
      ))}
    </svg>
  )
}

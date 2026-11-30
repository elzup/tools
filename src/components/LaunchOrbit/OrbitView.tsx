import { useTheme } from '@mui/material'
import { earthAt, toRotating, type Vec3 } from './orbit'

type Props = {
  path: Vec3[]
  sampleEvery: number
  // 0..1 のどこまで描いたか
  progress: number
  isRotating: boolean
}

const SIZE = 560
// 地球軌道が画面の半分強に収まる最小の表示半径 (AU)
const MIN_VIEW_R = 1.6
const MAX_VIEW_R = 10

const viewRadius = (points: Vec3[]): number =>
  Math.min(
    MAX_VIEW_R,
    Math.max(MIN_VIEW_R, ...points.map((p) => Math.hypot(p[0], p[1]) * 1.1))
  )

export const OrbitView = ({
  path,
  sampleEvery,
  progress,
  isRotating,
}: Props) => {
  const { palette } = useTheme()
  const frame = (p: Vec3, i: number): Vec3 =>
    isRotating ? toRotating(p, i * sampleEvery) : p
  const points = path.map(frame)
  const count = Math.max(1, Math.ceil(progress * points.length))
  const shown = points.slice(0, count)
  const radius = viewRadius(points)
  const scale = SIZE / 2 / radius
  const sx = (p: Vec3) => SIZE / 2 + p[0] * scale
  // 画面の上を +y (地球の進行方向) にする
  const sy = (p: Vec3) => SIZE / 2 - p[1] * scale
  const t = (count - 1) * sampleEvery
  const earth = isRotating ? ([1, 0, 0] as Vec3) : earthAt(t)
  const head = shown[shown.length - 1]
  const d = shown
    .map(
      (p, i) => `${i === 0 ? 'M' : 'L'}${sx(p).toFixed(1)},${sy(p).toFixed(1)}`
    )
    .join(' ')

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ maxWidth: SIZE, background: '#0b1020', borderRadius: 12 }}
    >
      <title>軌道の上面図</title>
      <circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={scale}
        fill="none"
        stroke="#3b82f655"
        strokeDasharray="6 6"
      />
      {radius > 5 ? (
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={5.2 * scale}
          fill="none"
          stroke="#f59e0b44"
          strokeDasharray="6 6"
        />
      ) : null}
      <circle cx={SIZE / 2} cy={SIZE / 2} r={10} fill="#fbbf24" />
      <path d={d} fill="none" stroke={palette.secondary.main} strokeWidth={2} />
      <circle cx={sx(earth)} cy={sy(earth)} r={8} fill="#3b82f6" />
      {head ? (
        <circle cx={sx(head)} cy={sy(head)} r={5} fill="#f87171" />
      ) : null}
      <text x={12} y={26} fill="#cbd5e1" fontSize={18} fontFamily="monospace">
        {`${t.toFixed(1)} 年後`}
      </text>
      <text x={12} y={SIZE - 14} fill="#64748b" fontSize={14}>
        {isRotating ? '地球と一緒に回る視点' : '太陽を固定した視点'}
        {` / 表示半径 ${radius.toFixed(1)} AU`}
      </text>
    </svg>
  )
}

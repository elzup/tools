import { Box, Paper, Slider, Typography, useTheme } from '@mui/material'
import { formatInstant, instantAt } from './bytes'
import { LAYER_COLOR } from './parts'
import {
  BASE_UNIX,
  type Clock,
  computeTimes,
  ntpDelay,
  ntpOffset,
} from './timing'

const W = 560
const H = 300
const TOP = 44
const BOTTOM = 36
const CLIENT_X = 150
const SERVER_X = 410
// これ未満の誤差は表示の丸め程度なので強調しない
const ASYMMETRY_NOTICE_SEC = 0.0005

const clockText = (offsetSec: number) =>
  formatInstant(instantAt(BASE_UNIX, offsetSec)).slice(11, 26)

const ms = (sec: number) => `${(sec * 1000).toFixed(3)} ms`

type SliderDef = {
  key: keyof Clock
  label: string
  min: number
  max: number
}

const SLIDERS: SliderDef[] = [
  {
    key: 'thetaMs',
    label: '本当の時計のずれ θ (サーバー − クライアント)',
    min: -200,
    max: 200,
  },
  { key: 'outMs', label: '行きの片道遅延', min: 1, max: 150 },
  { key: 'backMs', label: '帰りの片道遅延', min: 1, max: 150 },
]

const TimeSync = ({
  clock,
  onChange,
}: {
  clock: Clock
  onChange: (c: Clock) => void
}) => {
  const theme = useTheme()
  const text = theme.palette.text.primary
  const muted = theme.palette.text.secondary
  const t = computeTimes(clock)
  const theta = clock.thetaMs / 1000
  // 縦軸は「本当の時刻」。クライアント時計の読みに θ を足すと本当の時刻になる
  const real = { t1: t.t1 + theta, t2: t.t2, t3: t.t3, t4: t.t4 + theta }
  const span = real.t4 - real.t1
  const y = (sec: number) => TOP + ((sec - real.t1) / span) * (H - TOP - BOTTOM)
  const offset = ntpOffset(t)
  const delay = ntpDelay(t)
  const error = offset - theta

  const arrow = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    label: string
  ) => (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={2}
        markerEnd="url(#ntp-arrow)"
      />
      <text
        x={(x1 + x2) / 2}
        y={(y1 + y2) / 2 - 6}
        textAnchor="middle"
        fontSize={11}
        fill={text}
        stroke={theme.palette.background.paper}
        strokeWidth={3}
        paintOrder="stroke"
      >
        {label}
      </text>
    </g>
  )

  // T2 と T3 は数十 µs しか離れず重なるので、ラベルだけ上下に逃がす
  const mark = (
    x: number,
    yy: number,
    name: string,
    value: string,
    side: 'left' | 'right',
    dy = 4
  ) => (
    <g>
      <circle cx={x} cy={yy} r={4} fill={LAYER_COLOR.ntp} />
      <text
        x={side === 'left' ? x - 10 : x + 10}
        y={yy + dy}
        textAnchor={side === 'left' ? 'end' : 'start'}
        fontSize={11}
        fontFamily="monospace"
        fill={text}
      >
        <tspan fontWeight={700}>{name}</tspan> {value}
      </text>
    </g>
  )

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        <Box sx={{ flex: '1 1 420px', minWidth: 0 }}>
          <Box
            component="svg"
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="クライアントとサーバーの時間軸。T1 で送ったリクエストが T2 に届き、T3 で返した応答が T4 に届く"
            sx={{ width: '100%', height: 'auto', display: 'block' }}
          >
            <defs>
              <marker
                id="ntp-arrow"
                viewBox="0 0 10 10"
                refX={9}
                refY={5}
                markerWidth={7}
                markerHeight={7}
                orient="auto"
              >
                <path d="M0,0 L10,5 L0,10 z" fill={muted} />
              </marker>
            </defs>
            {[
              { x: CLIENT_X, label: 'クライアント (θ ずれた時計)' },
              { x: SERVER_X, label: 'サーバー (正しい時計)' },
            ].map((axis) => (
              <g key={axis.x}>
                <text
                  x={axis.x}
                  y={18}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={text}
                >
                  {axis.label}
                </text>
                <line
                  x1={axis.x}
                  y1={28}
                  x2={axis.x}
                  y2={H - 14}
                  stroke={muted}
                  strokeWidth={1.5}
                />
              </g>
            ))}
            <text
              x={W - 6}
              y={H - 4}
              textAnchor="end"
              fontSize={10}
              fill={muted}
            >
              ↓ 本当の時刻
            </text>
            {arrow(
              CLIENT_X,
              y(real.t1),
              SERVER_X,
              y(real.t2),
              LAYER_COLOR.ntp,
              `リクエスト ${clock.outMs} ms`
            )}
            {arrow(
              SERVER_X,
              y(real.t3),
              CLIENT_X,
              y(real.t4),
              LAYER_COLOR.ntp,
              `応答 ${clock.backMs} ms`
            )}
            {mark(CLIENT_X, y(real.t1), 'T1', clockText(t.t1), 'left')}
            {mark(SERVER_X, y(real.t2), 'T2', clockText(t.t2), 'right', -4)}
            {mark(SERVER_X, y(real.t3), 'T3', clockText(t.t3), 'right', 14)}
            {mark(CLIENT_X, y(real.t4), 'T4', clockText(t.t4), 'left')}
          </Box>
        </Box>
        <Box sx={{ flex: '1 1 260px' }}>
          {SLIDERS.map((s) => (
            <Box key={s.key} sx={{ mb: 1 }}>
              <Typography variant="body2">
                {s.label}: <b>{clock[s.key]} ms</b>
              </Typography>
              <Slider
                size="small"
                min={s.min}
                max={s.max}
                value={clock[s.key]}
                onChange={(_, v) =>
                  onChange({ ...clock, [s.key]: v as number })
                }
              />
            </Box>
          ))}
          <Box
            sx={{
              fontFamily: 'monospace',
              fontSize: 13,
              lineHeight: 1.8,
              whiteSpace: 'pre',
              overflowX: 'auto',
            }}
          >
            <div>offset = ((T2 − T1) + (T3 − T4)) / 2</div>
            <div>
              {'       '}= ({ms(t.t2 - t.t1)} + {ms(t.t3 - t.t4)}) / 2
            </div>
            <div>
              {'       '}= <b>{ms(offset)}</b>
            </div>
            <div>
              delay = (T4 − T1) − (T3 − T2) = <b>{ms(delay)}</b>
            </div>
          </Box>
          <Typography
            variant="body2"
            sx={{ mt: 1 }}
            color={
              Math.abs(error) > ASYMMETRY_NOTICE_SEC
                ? 'error'
                : 'text.secondary'
            }
          >
            本当のずれ θ = {ms(theta)} との差 {ms(error)} = (行き − 帰り) / 2。
            行きと帰りが同じ長さだと仮定しているので、経路が非対称だとその半分がそのまま誤差になる。
          </Typography>
        </Box>
      </Box>
    </Paper>
  )
}

export default TimeSync

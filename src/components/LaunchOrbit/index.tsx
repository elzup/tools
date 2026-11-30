import {
  Button,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OrbitView } from './OrbitView'
import {
  addResult,
  DIRECTION_LABEL,
  DIRECTIONS,
  type Direction,
  directionVec,
  emptyStats,
  EARTH_ESCAPE_KMS,
  hitRatio,
  OUTCOME_LABEL,
  OUTCOMES,
  type Outcome,
  type OutcomeStats,
  randomDirection,
  ratioOf,
  seededRandom,
  simulateLaunch,
  vInfinityKms,
} from './orbit'

// 1 本の軌跡を 100 年分 0.02 年刻みで持つと 5000 点。描画が重くならない上限
const SAMPLE_EVERY = 0.02
const ANIMATION_MS = 6000
const MC_TRIALS = 300
// 1 フレームで回す試行数。100 年 1 本で約 40ms なので 4 本で 1 フレーム 160ms 程度に抑える
const MC_CHUNK = 4
const OUTCOME_COLOR: Record<Outcome, string> = {
  sun: '#f59e0b',
  escape: '#a855f7',
  return: '#3b82f6',
  orbit: '#64748b',
}

const pct = (v: number) =>
  v < 0.001 && v > 0 ? `${(v * 100).toFixed(4)}%` : `${(v * 100).toFixed(1)}%`

const useProgress = (key: string): number => {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const start = performance.now()
    let id = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ANIMATION_MS)
      setProgress(p)
      if (p < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [key])
  return progress
}

const useMonteCarlo = (surfaceKms: number, years: number, runId: number) => {
  const [stats, setStats] = useState<OutcomeStats>(emptyStats())
  const cancelRef = useRef(false)
  useEffect(() => {
    if (runId === 0) return
    cancelRef.current = false
    const rand = seededRandom(runId)
    const step = (acc: OutcomeStats) => {
      if (cancelRef.current || acc.trials >= MC_TRIALS) return
      const next = Array.from({ length: MC_CHUNK }).reduce<OutcomeStats>(
        (s) =>
          addResult(
            s,
            simulateLaunch({ surfaceKms, dir: randomDirection(rand), years })
          ),
        acc
      )
      setStats(next)
      setTimeout(() => step(next), 0)
    }
    setStats(emptyStats())
    setTimeout(() => step(emptyStats()), 0)
    return () => {
      cancelRef.current = true
    }
  }, [surfaceKms, years, runId])
  return stats
}

const StatsBar = ({ stats }: { stats: OutcomeStats }) => (
  <div>
    <div
      style={{
        display: 'flex',
        height: 28,
        borderRadius: 6,
        overflow: 'hidden',
      }}
    >
      {OUTCOMES.map((o) => (
        <div
          key={o}
          style={{
            width: pct(ratioOf(stats, o)),
            background: OUTCOME_COLOR[o],
          }}
        />
      ))}
    </div>
    <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0' }}>
      {OUTCOMES.map((o) => (
        <li key={o}>
          <span style={{ color: OUTCOME_COLOR[o] }}>■</span>{' '}
          {`${OUTCOME_LABEL[o]}: ${pct(ratioOf(stats, o))} (${stats.counts[o]})`}
        </li>
      ))}
      <li>{`└ うち地球に衝突: ${pct(hitRatio(stats))}`}</li>
    </ul>
    <Typography variant="caption">{`${stats.trials} / ${MC_TRIALS} 発`}</Typography>
  </div>
)

const LaunchOrbit = () => {
  const [surfaceKms, setSurfaceKms] = useState(17)
  const [direction, setDirection] = useState<Direction>('prograde')
  const [years, setYears] = useState(100)
  const [isRotating, setIsRotating] = useState(false)
  const [runId, setRunId] = useState(0)

  const result = useMemo(
    () =>
      simulateLaunch({
        surfaceKms,
        dir: directionVec(direction),
        years,
        sampleEvery: SAMPLE_EVERY,
      }),
    [surfaceKms, direction, years]
  )
  const progress = useProgress(`${surfaceKms}-${direction}-${years}`)
  const stats = useMonteCarlo(surfaceKms, years, runId)

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Typography variant="body2">
        地表から打ち出した物体が、地球の重力圏を抜けたあと太陽・地球・木星の重力でどこへ行くかを計算します。
        {`地球を出るには ${EARTH_ESCAPE_KMS} km/s 必要で、それを超えた分 (今は ${vInfinityKms(surfaceKms).toFixed(1)} km/s) が地球から離れる速さになります。`}
      </Typography>
      <div>
        <Typography>{`地表での速さ: ${surfaceKms} km/s`}</Typography>
        <Slider
          value={surfaceKms}
          min={11.5}
          max={42}
          step={0.5}
          onChange={(_, v) => setSurfaceKms(v as number)}
          marks={[12, 17, 32].map((v) => ({ value: v, label: `${v}` }))}
        />
        <Typography>{`計算する期間: ${years} 年`}</Typography>
        <Slider
          value={years}
          min={5}
          max={200}
          step={5}
          onChange={(_, v) => setYears(v as number)}
        />
      </div>
      <ToggleButtonGroup
        exclusive
        value={direction}
        onChange={(_, v) => v && setDirection(v)}
        size="small"
        style={{ flexWrap: 'wrap' }}
      >
        {DIRECTIONS.map((d) => (
          <ToggleButton key={d} value={d}>
            {DIRECTION_LABEL[d]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <ToggleButtonGroup
        exclusive
        value={isRotating}
        onChange={(_, v) => v !== null && setIsRotating(v)}
        size="small"
      >
        <ToggleButton value={false}>太陽を固定</ToggleButton>
        <ToggleButton value={true}>地球と一緒に回る</ToggleButton>
      </ToggleButtonGroup>
      <OrbitView
        path={result.path}
        sampleEvery={SAMPLE_EVERY}
        progress={progress}
        isRotating={isRotating}
      />
      <Typography>
        {`結末: ${OUTCOME_LABEL[result.outcome]} (${result.endYear.toFixed(1)} 年)`}
        {result.returnYear !== null
          ? ` / 最初に戻ってきたのは ${result.returnYear.toFixed(1)} 年後、接近 ${result.encounters} 回、衝突確率 ${pct(result.hitProbability)}`
          : ''}
      </Typography>
      <div>
        <Typography variant="h6">全方向にランダムに打ったら？</Typography>
        <Button variant="contained" onClick={() => setRunId((n) => n + 1)}>
          {`${surfaceKms} km/s で ${MC_TRIALS} 発打つ`}
        </Button>
        {runId > 0 ? <StatsBar stats={stats} /> : null}
      </div>
      <Typography variant="caption" color="text.secondary">
        近似: 地球と木星は円軌道、地球の自転と大気は無視。地球の重力圏 (Hill
        半径 0.01 AU)
        の外から打ち出す。衝突は重力圏に入るたびに、地球の重力で広がった当たり判定の面積の割合を確率として足し合わせる。
      </Typography>
    </div>
  )
}

export default LaunchOrbit

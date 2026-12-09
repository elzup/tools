import {
  Button,
  Slider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useTheme,
} from '@mui/material'
import { useCallback, useEffect, useState } from 'react'
import { SweepChart, toSeriesPoints } from './SweepChart'
import {
  type AbilityDistribution,
  type CutoffStats,
  cutoffSteps,
  mulberry32,
  sweep,
  theoreticalSuccess,
} from './sim'

type Config = {
  count: number
  noiseRatio: number
  ability: AbilityDistribution
  trials: number
  markerRatio: number
}

const DEFAULT_CONFIG: Config = {
  count: 50,
  noiseRatio: 0.3,
  ability: 'normal',
  trials: 2000,
  markerRatio: 1 / Math.E,
}

// 横軸の解像度。これ以上細かくしても試行のばらつきの方が大きく、計算だけが増える
const MAX_CUTOFF_STEPS = 50
// 毎回同じ曲線が出るよう固定する (パラメータを変えたときの差だけを見せたい)
const SEED = 20260914

type Result = {
  // スライダーを動かしただけで未再計算のときも、表示は計算に使った値に合わせる
  count: number
  noiseRatio: number
  noisy: CutoffStats[]
  clean: CutoffStats[]
}

const runSweep = (config: Config): Result => {
  const cutoffs = cutoffSteps(config.count, MAX_CUTOFF_STEPS)
  const run = (noiseRatio: number) =>
    sweep(
      config.count,
      { ability: config.ability, noiseRatio },
      config.trials,
      cutoffs,
      mulberry32(SEED)
    )
  return {
    count: config.count,
    noiseRatio: config.noiseRatio,
    noisy: run(config.noiseRatio),
    clean: run(0),
  }
}

const bestOf = (stats: CutoffStats[], pick: (stat: CutoffStats) => number) =>
  stats.reduce((best, stat) => (pick(stat) > pick(best) ? stat : best))

const nearestOf = (stats: CutoffStats[], ratio: number) =>
  stats.reduce((near, stat) =>
    Math.abs(stat.ratio - ratio) < Math.abs(near.ratio - ratio) ? stat : near
  )

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

const SecretaryProblem = () => {
  const theme = useTheme()
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG)
  const [result, setResult] = useState<Result | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const update = <K extends keyof Config>(key: K, value: Config[K]) =>
    setConfig((current) => ({ ...current, [key]: value }))

  const execute = useCallback((target: Config) => {
    setIsRunning(true)
    // 「計算中」を先に描画させてから重い同期計算に入る
    setTimeout(() => {
      setResult(runSweep(target))
      setIsRunning(false)
    }, 0)
  }, [])

  useEffect(() => {
    execute(DEFAULT_CONFIG)
  }, [execute])

  const colors = {
    noisy: theme.palette.primary.main,
    clean: theme.palette.text.secondary,
    theory: theme.palette.success.main,
  }

  return (
    <Stack spacing={2}>
      <Typography variant="body2">
        N 人の候補者を 1 人ずつ面接し、その場で採否を決める
        (見送った人は戻らない)。 最初の r·N
        人は見るだけにして、その後「それまでの最高」を初めて超えた人を採る。
        実力が正確に見えるなら r = 1/e で最良の人を取れる確率が約 37% になる。
        面接の評価にノイズが乗るとどう崩れるかを試す。
      </Typography>

      <Stack spacing={1}>
        <Typography variant="caption">候補者数 N = {config.count}</Typography>
        <Slider
          value={config.count}
          min={5}
          max={200}
          onChange={(_, value) => update('count', value as number)}
        />
        <Typography variant="caption">
          評価ノイズ (実力の標準偏差比) = {config.noiseRatio.toFixed(2)}
        </Typography>
        <Slider
          value={config.noiseRatio}
          min={0}
          max={2}
          step={0.05}
          onChange={(_, value) => update('noiseRatio', value as number)}
        />
        <Typography variant="caption">試行回数 = {config.trials}</Typography>
        <Slider
          value={config.trials}
          min={200}
          max={10000}
          step={200}
          onChange={(_, value) => update('trials', value as number)}
        />
        <ToggleButtonGroup
          size="small"
          exclusive
          value={config.ability}
          onChange={(_, value: AbilityDistribution | null) =>
            value && update('ability', value)
          }
        >
          <ToggleButton value="normal">実力: 正規分布</ToggleButton>
          <ToggleButton value="uniform">実力: 一様分布</ToggleButton>
        </ToggleButtonGroup>
        <Button
          variant="contained"
          disabled={isRunning}
          onClick={() => execute(config)}
        >
          {isRunning ? '計算中…' : 'シミュレーション'}
        </Button>
      </Stack>

      {result && (
        <ResultView
          result={result}
          config={config}
          colors={colors}
          onMarkerChange={(ratio) => update('markerRatio', ratio)}
        />
      )}
    </Stack>
  )
}

type ResultViewProps = {
  result: Result
  config: Config
  colors: { noisy: string; clean: string; theory: string }
  onMarkerChange: (ratio: number) => void
}

const ResultView = ({
  result,
  config,
  colors,
  onMarkerChange,
}: ResultViewProps) => {
  const theory = result.clean.map((stat) => ({
    x: stat.ratio,
    y: theoreticalSuccess(result.count, stat.cutoff),
  }))
  const bestSuccess = bestOf(result.noisy, (stat) => stat.successRate)
  const bestPercentile = bestOf(result.noisy, (stat) => stat.meanPercentile)
  const marked = nearestOf(result.noisy, config.markerRatio)
  const noisyLabel = `ノイズ ${result.noiseRatio.toFixed(2)}`

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle2">最良の人を取れる確率</Typography>
      <SweepChart
        series={[
          {
            label: '理論 (ノイズ無し)',
            color: colors.theory,
            points: theory,
            isDashed: true,
          },
          {
            label: 'ノイズ無し',
            color: colors.clean,
            points: toSeriesPoints(result.clean, (s) => s.successRate),
          },
          {
            label: noisyLabel,
            color: colors.noisy,
            points: toSeriesPoints(result.noisy, (s) => s.successRate),
          },
        ]}
        markerRatio={config.markerRatio}
        yLabel="最良を取れる確率"
        yMin={0}
        yMax={0.5}
      />
      <Typography variant="subtitle2">
        選んだ人の平均パーセンタイル (1 = 最良)
      </Typography>
      <SweepChart
        series={[
          {
            label: 'ノイズ無し',
            color: colors.clean,
            points: toSeriesPoints(result.clean, (s) => s.meanPercentile),
          },
          {
            label: noisyLabel,
            color: colors.noisy,
            points: toSeriesPoints(result.noisy, (s) => s.meanPercentile),
          },
        ]}
        markerRatio={config.markerRatio}
        yLabel="平均パーセンタイル"
        yMin={0.5}
        yMax={1}
      />
      <Typography variant="caption">
        緑破線 = 理論値 / 灰 = ノイズ無しの試行 / 青 = {noisyLabel} の試行 /
        橙の縦線 = 下のスライダーで選んだ見送り率
      </Typography>
      <Typography variant="caption">
        見送り率 r = {percent(config.markerRatio)}
      </Typography>
      <Slider
        value={config.markerRatio}
        min={0}
        max={1}
        step={0.01}
        onChange={(_, value) => onMarkerChange(value as number)}
      />
      <Typography variant="body2">
        r = {percent(marked.ratio)}: 最良を取れる確率{' '}
        {percent(marked.successRate)}
        、平均パーセンタイル {percent(marked.meanPercentile)}
        、最後の 1 人を取らされた割合 {percent(marked.forcedRate)}
      </Typography>
      <Typography variant="body2">
        {noisyLabel} での最適: 最良狙いなら r = {percent(bestSuccess.ratio)} (
        {percent(bestSuccess.successRate)})、平均の質狙いなら r ={' '}
        {percent(bestPercentile.ratio)} (平均パーセンタイル{' '}
        {percent(bestPercentile.meanPercentile)})
      </Typography>
    </Stack>
  )
}

export default SecretaryProblem

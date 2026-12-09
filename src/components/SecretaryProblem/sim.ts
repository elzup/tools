export type AbilityDistribution = 'uniform' | 'normal'

export type Scenario = {
  ability: AbilityDistribution
  // 実力の標準偏差に対する比。分布ごとにスケールが違っても同じ値で比較できるようにする
  noiseRatio: number
}

export type Candidates = {
  truth: number[]
  observed: number[]
}

export type Selection = {
  chosenIndex: number
  // 見送り後に観測最高を超える人が現れず、最後の 1 人を取らされた
  isForced: boolean
}

export type Outcome = Selection & {
  isBest: boolean
  // 選んだ人の真の実力の順位 (0 = 最良)
  trueRank: number
  // 1 = 最良, 0 = 最悪
  percentile: number
}

export type CutoffStats = {
  cutoff: number
  ratio: number
  successRate: number
  meanPercentile: number
  forcedRate: number
}

export type Rng = () => number

const UNIFORM_SD = 1 / Math.sqrt(12)

// 再現性のある試行列が欲しい (同じ seed で A/B を同じ乱数列から比べる) ので Math.random を使わない
export const mulberry32 = (seed: number): Rng => {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const gaussian = (rng: Rng) => {
  // Box-Muller。log(0) を避けるため 1 - u を使う
  const u = 1 - rng()
  const v = rng()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

const abilitySd = (ability: AbilityDistribution) =>
  ability === 'uniform' ? UNIFORM_SD : 1

const drawAbility = (ability: AbilityDistribution, rng: Rng) =>
  ability === 'uniform' ? rng() : gaussian(rng)

export const generateCandidates = (
  count: number,
  scenario: Scenario,
  rng: Rng
): Candidates => {
  const noiseSd = scenario.noiseRatio * abilitySd(scenario.ability)
  const truth = Array.from({ length: count }, () =>
    drawAbility(scenario.ability, rng)
  )
  const observed = truth.map((value) =>
    noiseSd === 0 ? value : value + noiseSd * gaussian(rng)
  )
  return { truth, observed }
}

// 最初の cutoff 人は見送り、その最高観測値を初めて超えた人を採用する
export const selectCandidate = (
  observed: number[],
  cutoff: number
): Selection => {
  const threshold = Math.max(-Infinity, ...observed.slice(0, cutoff))
  for (let index = cutoff; index < observed.length; index++) {
    if (observed[index] > threshold)
      return { chosenIndex: index, isForced: false }
  }
  return { chosenIndex: observed.length - 1, isForced: cutoff > 0 }
}

export const evaluate = (candidates: Candidates, cutoff: number): Outcome => {
  const selection = selectCandidate(candidates.observed, cutoff)
  const chosenTruth = candidates.truth[selection.chosenIndex]
  const trueRank = candidates.truth.filter(
    (value) => value > chosenTruth
  ).length
  const count = candidates.truth.length
  return {
    ...selection,
    isBest: trueRank === 0,
    trueRank,
    percentile: count === 1 ? 1 : 1 - trueRank / (count - 1),
  }
}

export const cutoffSteps = (count: number, maxSteps: number) => {
  const step = Math.max(1, Math.ceil(count / maxSteps))
  const steps = Array.from(
    { length: Math.floor((count - 1) / step) + 1 },
    (_, index) => index * step
  )
  return steps[steps.length - 1] === count - 1 ? steps : [...steps, count - 1]
}

// 全 cutoff を同じ候補列で評価する (共通乱数法)。曲線の凸凹が試行ごとのばらつきで歪まない
export const sweep = (
  count: number,
  scenario: Scenario,
  trials: number,
  cutoffs: number[],
  rng: Rng
): CutoffStats[] => {
  // 試行数 × cutoff 数 (最大 数百万回) の集計なので、関数内に閉じた累積バッファだけは破壊的に足し込む
  const success = new Float64Array(cutoffs.length)
  const percentile = new Float64Array(cutoffs.length)
  const forced = new Float64Array(cutoffs.length)
  for (let trial = 0; trial < trials; trial++) {
    const candidates = generateCandidates(count, scenario, rng)
    cutoffs.forEach((cutoff, index) => {
      const outcome = evaluate(candidates, cutoff)
      success[index] += outcome.isBest ? 1 : 0
      percentile[index] += outcome.percentile
      forced[index] += outcome.isForced ? 1 : 0
    })
  }
  return cutoffs.map((cutoff, index) => ({
    cutoff,
    ratio: cutoff / count,
    successRate: success[index] / trials,
    meanPercentile: percentile[index] / trials,
    forcedRate: forced[index] / trials,
  }))
}

// 観測にノイズが無いときの厳密解。順位だけで決まるので実力の分布形には依存しない
export const theoreticalSuccess = (count: number, cutoff: number) => {
  if (cutoff === 0) return 1 / count
  let sum = 0
  for (let index = cutoff + 1; index <= count; index++) sum += 1 / (index - 1)
  return (cutoff / count) * sum
}

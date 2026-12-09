import {
  cutoffSteps,
  evaluate,
  mulberry32,
  selectCandidate,
  sweep,
  theoreticalSuccess,
} from '../../components/SecretaryProblem/sim'

describe('SecretaryProblem sim', () => {
  test('見送った中の最高を初めて超えた人を採る', () => {
    expect(selectCandidate([3, 5, 1, 4, 6, 9], 2)).toEqual({
      chosenIndex: 4,
      isForced: false,
    })
  })

  test('誰も超えなければ最後の 1 人を取らされる', () => {
    expect(selectCandidate([9, 1, 2], 1)).toEqual({
      chosenIndex: 2,
      isForced: true,
    })
    expect(selectCandidate([9, 1, 2], 0)).toEqual({
      chosenIndex: 0,
      isForced: false,
    })
  })

  test('真の順位とパーセンタイルを出す', () => {
    const outcome = evaluate({ truth: [1, 3, 2], observed: [1, 3, 2] }, 1)
    expect(outcome).toMatchObject({ isBest: true, trueRank: 0, percentile: 1 })
  })

  test('cutoffSteps は 0 と N-1 を含む', () => {
    const steps = cutoffSteps(100, 50)
    expect(steps[0]).toBe(0)
    expect(steps[steps.length - 1]).toBe(99)
    expect(cutoffSteps(5, 50)).toEqual([0, 1, 2, 3, 4])
  })

  test('理論値: N が大きいと 1/e 付近で約 37%', () => {
    const count = 1000
    expect(theoreticalSuccess(count, Math.round(count / Math.E))).toBeCloseTo(
      1 / Math.E,
      2
    )
    expect(theoreticalSuccess(count, 0)).toBe(1 / count)
  })

  test('ノイズ無しの試行は理論値に近い', () => {
    const count = 20
    const cutoff = 7
    const [stat] = sweep(
      count,
      { ability: 'uniform', noiseRatio: 0 },
      20000,
      [cutoff],
      mulberry32(1)
    )
    expect(
      Math.abs(stat.successRate - theoreticalSuccess(count, cutoff))
    ).toBeLessThan(0.02)
  })

  test('ノイズが大きいと最良を取れる確率が下がる', () => {
    const run = (noiseRatio: number) =>
      sweep(20, { ability: 'normal', noiseRatio }, 5000, [7], mulberry32(2))[0]
        .successRate
    expect(run(1.5)).toBeLessThan(run(0))
  })
})

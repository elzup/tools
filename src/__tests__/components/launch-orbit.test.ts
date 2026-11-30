import { describe, expect, it } from 'vitest'
import {
  directionVec,
  encounterHitProbability,
  KMS_PER_AU_YR,
  simulateLaunch,
  vInfinityKms,
} from '../../components/LaunchOrbit/orbit'

const launch = (
  surfaceKms: number,
  dir: Parameters<typeof directionVec>[0],
  years = 20
) => simulateLaunch({ surfaceKms, dir: directionVec(dir), years })

describe('launch-orbit', () => {
  it('地球脱出速度ちょうどなら余剰速度は 0', () => {
    expect(vInfinityKms(11.186)).toBeCloseTo(0, 3)
    expect(vInfinityKms(17)).toBeCloseTo(12.8, 1)
  })

  it('公転方向に 17 km/s なら太陽系の外へ出る', () => {
    expect(launch(17, 'prograde').outcome).toBe('escape')
  })

  it('公転と逆向きに 32 km/s なら太陽に落ちる', () => {
    expect(launch(32, 'retrograde', 2).outcome).toBe('sun')
  })

  it('太陽側に打つと公転周期が 1 年のままなので 1 年後に地球へ戻る', () => {
    const result = launch(12, 'sunward', 3)
    expect(result.outcome).toBe('return')
    expect(result.returnYear).toBeCloseTo(1, 1)
  })

  it('接近 1 回の衝突確率は遅いほど重力で引き寄せられて大きい', () => {
    const slow = encounterHitProbability(3 / KMS_PER_AU_YR)
    const fast = encounterHitProbability(20 / KMS_PER_AU_YR)
    expect(slow).toBeGreaterThan(fast)
    expect(slow).toBeLessThan(1e-3)
  })
})

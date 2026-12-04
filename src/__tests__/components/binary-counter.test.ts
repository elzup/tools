import {
  BLOCK_GEAR_TEETH,
  PINION_TEETH,
  blockAngles,
  carriedAngle,
  displayedValue,
  frontDigit,
  isMeshing,
  pinionAngle,
} from '../../components/BinaryCounter/mechanism'

import {
  crankAngleOf,
  initialMotion,
  isMoving,
  jumpTo,
  pushOnce,
  setAuto,
  stepMotion,
} from '../../components/BinaryCounter/motion'

const BITS = 8

describe('motion', () => {
  it('+1 を 3 回積むと 3 カウント回って止まる', () => {
    const queued = pushOnce(pushOnce(pushOnce(initialMotion(2))))
    const settled = Array.from({ length: 40 }).reduce<{
      motion: typeof queued
      settledCount: number
    }>(
      ({ motion, settledCount }) => {
        const stepped = stepMotion(motion, 0.1)
        return {
          motion: stepped.motion,
          settledCount: settledCount + (stepped.hasSettled ? 1 : 0),
        }
      },
      { motion: queued, settledCount: 0 }
    )
    expect(settled.settledCount).toBe(3)
    expect(isMoving(settled.motion)).toBe(false)
    expect(crankAngleOf(settled.motion)).toBe(270)
  })

  it('連続運転を止めると押しかけの 1 回だけ回し切る', () => {
    const running = stepMotion(setAuto(initialMotion(1), true), 0.4).motion
    const stopped = setAuto(running, false)
    expect(stopped.target).toBe(1)
    expect(isMoving(stopped)).toBe(true)
  })

  it('jumpTo はその回数ぶん回した位置で止まる', () => {
    const jumped = jumpTo(initialMotion(1), 127)
    expect(crankAngleOf(jumped)).toBe(127 * 90)
    expect(isMoving(jumped)).toBe(false)
  })
})

describe('carriedAngle', () => {
  it('1 → 0 の回転 (90..180, 270..360) の間だけ送る', () => {
    expect(carriedAngle(0)).toBe(0)
    expect(carriedAngle(90)).toBe(0)
    expect(carriedAngle(135)).toBe(45)
    expect(carriedAngle(180)).toBe(90)
    expect(carriedAngle(270)).toBe(90)
    expect(carriedAngle(315)).toBe(135)
    expect(carriedAngle(360)).toBe(180)
    expect(carriedAngle(720)).toBe(360)
  })

  it('単調非減少', () => {
    const samples = Array.from({ length: 2000 }, (_, index) => index * 0.73)
    const values = samples.map(carriedAngle)
    values.slice(1).forEach((value, index) => {
      expect(value).toBeGreaterThanOrEqual(values[index])
    })
  })
})

describe('blockAngles', () => {
  it('整数カウント n で各ブロックは 90°·floor(n / 2^k) にいる', () => {
    Array.from({ length: 300 }, (_, n) => n).forEach((n) => {
      const angles = blockAngles(n * 90, BITS)
      angles.forEach((angle, bit) => {
        expect(angle).toBe(90 * Math.floor(n / 2 ** bit))
      })
    })
  })

  it('正面の数字が n の 2 進表記になり、桁数で桁あふれする', () => {
    Array.from({ length: 600 }, (_, n) => n).forEach((n) => {
      expect(displayedValue(blockAngles(n * 90, BITS))).toBe(n % 2 ** BITS)
    })
  })

  it('127 → 128 の途中では 8 個すべてが同じ角度だけ回っている', () => {
    const before = blockAngles(127 * 90, BITS)
    const middle = blockAngles(127.5 * 90, BITS)
    middle.forEach((angle, bit) => {
      expect(angle - before[bit]).toBeCloseTo(45)
    })
  })
})

describe('isMeshing', () => {
  it('1 → 0 の回転中だけ噛み合う', () => {
    expect(isMeshing(45)).toBe(false)
    expect(isMeshing(135)).toBe(true)
    expect(isMeshing(225)).toBe(false)
    expect(isMeshing(315)).toBe(true)
  })
})

describe('frontDigit / pinionAngle', () => {
  it('面は 0, 1, 0, 1 の順', () => {
    expect([0, 90, 180, 270, 360].map(frontDigit)).toEqual([0, 1, 0, 1, 0])
  })

  it('1 回の桁上がりでピニオンはちょうど歯数ぶん回り、歯の位相がずれない', () => {
    const toothPitch = 360 / PINION_TEETH
    const perCarry = Math.abs(pinionAngle(90))
    expect(perCarry).toBe((90 / 360) * BLOCK_GEAR_TEETH * toothPitch)
    expect(perCarry % toothPitch).toBe(0)
  })
})

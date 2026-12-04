import {
  LEVER_TAIL,
  LEVER_WIDTH,
  PANEL_GAP,
  PANEL_HEIGHT,
  PANEL_WIDTH,
  leverOverhang,
  leverPin,
  leverReach,
} from '../../components/BinaryCounter/dimensions'
import {
  LEVER_FALLEN,
  frontDigit,
  isPushing,
  leverAngle,
  leverAngles,
  panelAngles,
  pushedAngle,
  trailingOnes,
  displayedValue,
} from '../../components/BinaryCounter/mechanism'

import {
  FLIP_SHARE,
  countOf,
  dropProgressOf,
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
    expect(countOf(settled.motion)).toBe(3)
  })

  it('連続運転を止めると押しかけの 1 回だけ回し切る', () => {
    const running = stepMotion(setAuto(initialMotion(1), true), 0.4).motion
    const stopped = setAuto(running, false)
    expect(stopped.target).toBe(1)
    expect(isMoving(stopped)).toBe(true)
  })

  it('jumpTo はその回数ぶん裏返した位置で止まる', () => {
    const jumped = jumpTo(initialMotion(1), 127)
    expect(countOf(jumped)).toBe(127)
    expect(isMoving(jumped)).toBe(false)
  })

  it('裏返し終えてからレバーが垂れる', () => {
    const flipping = { ...pushOnce(initialMotion(1)), phase: FLIP_SHARE / 2 }
    expect(countOf(flipping)).toBeCloseTo(0.5)
    expect(dropProgressOf(flipping)).toBeNull()
    const dropping = { ...flipping, phase: (FLIP_SHARE + 1) / 2 }
    expect(countOf(dropping)).toBe(1)
    expect(dropProgressOf(dropping)).toBeCloseTo(0.5)
  })
})

describe('pushedAngle', () => {
  it('1 → 0 の半回転 (180..360) の間だけ左隣を押す', () => {
    expect(pushedAngle(0)).toBe(0)
    expect(pushedAngle(90)).toBe(0)
    expect(pushedAngle(180)).toBe(0)
    expect(pushedAngle(270)).toBe(90)
    expect(pushedAngle(360)).toBe(180)
    expect(pushedAngle(540)).toBe(180)
    expect(pushedAngle(720)).toBe(360)
  })

  it('単調非減少', () => {
    const samples = Array.from({ length: 2000 }, (_, index) => index * 0.73)
    const values = samples.map(pushedAngle)
    values.slice(1).forEach((value, index) => {
      expect(value).toBeGreaterThanOrEqual(values[index])
    })
  })
})

describe('panelAngles', () => {
  it('整数カウント n で各板は 180°·floor(n / 2^k) にいる', () => {
    Array.from({ length: 300 }, (_, n) => n).forEach((n) => {
      panelAngles(n, BITS).forEach((angle, bit) => {
        expect(angle).toBe(180 * Math.floor(n / 2 ** bit))
      })
    })
  })

  it('正面の数字が n の 2 進表記になり、桁数で桁あふれする', () => {
    Array.from({ length: 600 }, (_, n) => n).forEach((n) => {
      expect(displayedValue(panelAngles(n, BITS))).toBe(n % 2 ** BITS)
    })
  })

  it('127 → 128 の途中では 8 枚すべてが同じ角度だけ回っている (押されて一緒に回る)', () => {
    const before = panelAngles(127, BITS)
    const middle = panelAngles(127.5, BITS)
    middle.forEach((angle, bit) => {
      expect(angle - before[bit]).toBeCloseTo(90)
    })
  })

  it('0 → 1 では隣の板は動かない', () => {
    const before = panelAngles(4, BITS)
    const middle = panelAngles(4.5, BITS)
    expect(middle[0] - before[0]).toBeCloseTo(90)
    expect(middle.slice(1)).toEqual(before.slice(1))
  })
})

describe('isPushing / frontDigit', () => {
  it('1 → 0 に回っている間だけ押す', () => {
    expect(isPushing(90)).toBe(false)
    expect(isPushing(180)).toBe(false)
    expect(isPushing(270)).toBe(true)
    expect(isPushing(360)).toBe(false)
    expect(isPushing(450)).toBe(false)
  })

  it('板は 180° ごとに 0 と 1 を交互に見せる', () => {
    expect([0, 180, 360, 540].map(frontDigit)).toEqual([0, 1, 0, 1])
  })
})

describe('leverAngle', () => {
  it('0 を見せている板では垂れ、1 を見せている板では左へ倒れている', () => {
    expect(leverAngle(0, null)).toBe(0)
    expect(leverAngle(180, null)).toBe(LEVER_FALLEN)
    expect(leverAngle(360, null)).toBe(0)
  })

  it('0 → 1 の前半は垂れたまま、後半で倒れる', () => {
    expect(leverAngle(60, null)).toBe(0)
    expect(leverAngle(170, null)).toBe(LEVER_FALLEN)
  })

  it('1 → 0 の間は倒れたまま押し、回り終えてから垂れる', () => {
    expect(leverAngle(300, null)).toBe(LEVER_FALLEN)
    expect(leverAngle(360, 0)).toBe(LEVER_FALLEN)
    expect(leverAngle(360, 1)).toBe(0)
  })

  it('垂れていくのは 1 → 0 になった桁だけ', () => {
    const base = 0b0111
    const angles = panelAngles(base + 1, BITS)
    expect(trailingOnes(base)).toBe(3)
    expect(leverAngles(angles, base, 1).slice(0, 4)).toEqual([
      0,
      0,
      0,
      LEVER_FALLEN,
    ])
  })
})

describe('寸法', () => {
  it('倒れたレバーは左隣の板にかかり、垂れたレバーは自分の板の幅に収まる', () => {
    expect(leverOverhang).toBeGreaterThan(PANEL_GAP)
    expect(leverPin.x - LEVER_WIDTH / 2).toBeGreaterThan(-PANEL_WIDTH / 2)
    expect(leverPin.x + LEVER_TAIL).toBeLessThan(PANEL_WIDTH / 2)
  })

  it('垂れたレバーは板の下へはみ出す (台はそれより下に置く)', () => {
    expect(leverReach).toBeGreaterThan(PANEL_HEIGHT / 2)
  })
})

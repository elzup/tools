import { describe, expect, it } from 'vitest'
import {
  cycleHasTie,
  dieType,
  distinctCount,
  duel,
  duelMatrix,
  findCycle,
  fraction,
  parseFaces,
  simulateMatrix,
} from '../../components/NontransitiveDice/dice'
import { PRESETS } from '../../components/NontransitiveDice/presets'

const preset = (id: string) => {
  const p = PRESETS.find((q) => q.id === id)
  if (!p) throw new Error(`preset ${id} が無い`)
  return p.dice
}

describe('duel', () => {
  it('4,4,4,4,0,0 は 3 だけの目に 2/3 で勝つ', () => {
    const d = duel([4, 4, 4, 4, 0, 0], [3, 3, 3, 3, 3, 3])
    expect(d).toEqual({ win: 24, lose: 12, tie: 0, total: 36 })
    expect(fraction(d.win, d.total)).toBe('2/3')
  })
})

describe('findCycle', () => {
  it('ユーザー指定の 4 個は全部の矢印が 2/3 の 4 すくみ', () => {
    const cycle = findCycle(duelMatrix(preset('four-7')))
    expect(cycle).not.toBeNull()
    expect(cycle?.map((e) => e.p)).toEqual([2 / 3, 2 / 3, 2 / 3, 2 / 3])
  })

  it('すくまない例以外の全プリセットが全員を 1 周するすくみになっている', () => {
    for (const p of PRESETS.filter((q) => q.id !== 'arithmetic')) {
      const cycle = findCycle(duelMatrix(p.dice))
      expect(cycle?.length, p.id).toBe(p.dice.length)
    }
  })

  it('等差の目どうしは平均の大きい方が勝ち越し、すくまない', () => {
    const matrix = duelMatrix(preset('arithmetic'))
    expect(findCycle(matrix)).toBeNull()
    // 平均 5.5 の B は平均 5 の A, C に勝ち越し、平均が同じ A, C は勝ち負けが同数
    expect(matrix[1][0].win).toBeGreaterThan(matrix[1][0].lose)
    expect(matrix[0][2].win).toBe(matrix[0][2].lose)
  })

  it('普通のサイコロ 3 個ではすくみにならない', () => {
    const normal = [1, 2, 3, 4, 5, 6]
    expect(findCycle(duelMatrix([normal, normal, normal]))).toBeNull()
  })
})

describe('プリセットの値の種類と引き分け', () => {
  it.each([
    ['four-7', 7, false],
    ['four-6', 6, false],
    ['four-4-tie', 4, true],
    ['three-5', 5, false],
    ['three-6', 6, false],
    ['three-4-tie', 4, true],
  ] as const)('%s は %i 種 / 引き分け %s', (id, kinds, isTie) => {
    const matrix = duelMatrix(preset(id))
    const cycle = findCycle(matrix)
    if (!cycle) throw new Error(`${id} がすくみになっていない`)
    expect(distinctCount(preset(id))).toBe(kinds)
    expect(cycleHasTie(matrix, cycle)).toBe(isTie)
  })
})

describe('特徴を付けたプリセット', () => {
  const sums = (id: string) => preset(id).map((d) => d.reduce((a, b) => a + b))
  const weakest = (id: string) => {
    const matrix = duelMatrix(preset(id))
    const cycle = findCycle(matrix)
    if (!cycle) throw new Error(`${id} がすくみになっていない`)
    const e = cycle.reduce((a, b) => (b.p < a.p ? b : a))
    return fraction(matrix[e.from][e.to].win, matrix[e.from][e.to].total)
  }
  const isPrime = (v: number) =>
    v >= 2 &&
    Array.from({ length: Math.floor(Math.sqrt(v)) - 1 }, (_, i) => i + 2).every(
      (k) => v % k !== 0
    )

  it.each([
    ['zigzag-4', 24, '7/12'],
    ['serial-24', 75, '11/18'],
    ['serial-18', 57, '7/12'],
    ['prime-distinct', 224, '7/12'],
    ['prime-4', 48, '5/9'],
    ['square-3', 36, '5/9'],
  ] as const)('%s は合計が全部 %i で最弱の矢印が %s', (id, total, p) => {
    expect(new Set(sums(id))).toEqual(new Set([total]))
    expect(weakest(id)).toBe(p)
  })

  it('連番は 1 から順に 1 回ずつ使い切る', () => {
    for (const [id, n] of [
      ['serial-18', 18],
      ['serial-24', 24],
    ] as const) {
      // tsconfig の lib が ES2023 未満で toSorted が型に無いので、コピーしてから sort する
      const all = [...preset(id).flat()].sort((a, b) => a - b)
      expect(all).toEqual(Array.from({ length: n }, (_, i) => i + 1))
    }
  })

  it('素数・平方数のプリセットはその数だけで作られている', () => {
    expect(preset('prime-distinct').flat().every(isPrime)).toBe(true)
    expect(new Set(preset('prime-distinct').flat()).size).toBe(18)
    expect(preset('prime-4').flat().every(isPrime)).toBe(true)
    expect(
      preset('square-3')
        .flat()
        .every((v) => Number.isInteger(Math.sqrt(v)))
    ).toBe(true)
  })

  it('ギザギザは書いた順に 低・高 が交互に並ぶ', () => {
    for (const id of ['zigzag-3', 'zigzag-4']) {
      for (const d of preset(id)) {
        const isZigzag = d.every((v, i) =>
          i === 0 ? true : i % 2 === 1 ? v > d[i - 1] : v < d[i - 1]
        )
        expect(isZigzag, `${id} ${d}`).toBe(true)
      }
    }
  })
})

describe('simulateMatrix', () => {
  it('10 万回なら理論値 2/3 から 1% 以内に収まり、裏返しが対称', () => {
    const m = simulateMatrix(preset('four-7'), 100000, 1)
    expect(Math.abs(m[3][2].win / m[3][2].total - 2 / 3)).toBeLessThan(0.01)
    expect(m[2][3].lose).toBe(m[3][2].win)
  })
})

describe('parseFaces', () => {
  it('カンマや空白区切りの整数を読む', () => {
    expect(parseFaces('1, 1,1 5 5、5')).toEqual([1, 1, 1, 5, 5, 5])
  })
  it('小数や 1 面だけは受け付けない', () => {
    expect(parseFaces('1.5, 2')).toBeNull()
    expect(parseFaces('3')).toBeNull()
  })
  it('d20 まで読み、21 面は受け付けない', () => {
    expect(parseFaces(Array(20).fill(1).join(','))).toHaveLength(20)
    expect(parseFaces(Array(21).fill(1).join(','))).toBeNull()
  })
})

describe('種類を混ぜたプリセット', () => {
  // すくみの矢印を A から順に約分した分数で並べる
  const cycleFractions = (id: string) => {
    const matrix = duelMatrix(preset(id))
    const cycle = findCycle(matrix)
    if (!cycle) throw new Error(`${id} がすくみになっていない`)
    return cycle.map((e) =>
      fraction(matrix[e.from][e.to].win, matrix[e.from][e.to].total)
    )
  }

  it.each([
    ['mixed-4', 'd4 d6 d8 d12', ['2/3', '2/3', '2/3', '2/3']],
    ['mixed-5', 'd4 d20 d6 d8 d12', ['3/4', '2/3', '2/3', '2/3', '2/3']],
    ['mixed-3', 'd6 d20 d12', ['19/30', '29/48', '11/18']],
    ['lopsided', 'd4 d6 d20 d8', ['3/4', '3/4', '23/32', '17/32']],
  ] as const)('%s は %s で矢印が %j', (id, types, fractions) => {
    expect(preset(id).map(dieType).join(' ')).toBe(types)
    expect(cycleFractions(id)).toEqual(fractions)
  })

  it('d20 を混ぜた 3 すくみは 6 面だけの最強 7/12 を超える', () => {
    const matrix = duelMatrix(preset('mixed-3'))
    const cycle = findCycle(matrix)
    expect(Math.min(...(cycle ?? []).map((e) => e.p))).toBeGreaterThan(7 / 12)
  })

  it('4 本の勝率の平均は 3/4 を超えない (1 周すると A > A になるため)', () => {
    for (const p of PRESETS.filter((x) => x.dice.length === 4)) {
      const cycle = findCycle(duelMatrix(p.dice))
      if (!cycle) continue
      const mean = cycle.reduce((s, e) => s + e.p, 0) / cycle.length
      expect(mean, p.id).toBeLessThanOrEqual(3 / 4)
    }
  })
})

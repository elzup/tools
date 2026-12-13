import { describe, expect, it } from 'vitest'
import {
  analyzeTransitions,
  findBestRoute,
  getCellMoves,
} from '../../lib/pleccative/flow'
import { EMPTY_GRIDS, applyEdit } from '../../lib/pleccative/grid'
import { PRESETS } from '../../lib/pleccative/presets'
import { decode4Pow7, encode4Pow7 } from '../../lib/pleccative/space4pow7'
import type { Grid, TableSize } from '../../lib/pleccative/types'

const preset = (id: string): Grid => {
  const p = PRESETS.find((q) => q.id === id)
  if (!p) throw new Error(`preset ${id} が無い`)
  return p.grid
}

const routeOf = (
  analysis: ReturnType<typeof analyzeTransitions>,
  kind: string
) => {
  const r = analysis.routes.find((q) => q.kind === kind)
  if (!r) throw new Error(`route ${kind} が無い`)
  return r
}

describe('analyzeTransitions: フロー図の現在地', () => {
  it('V4 (#1214) は冪結合・単位元・準群・半群・モノイド・群・V4 に属する', () => {
    const a = analyzeTransitions(decode4Pow7(1214), 4)
    expect(a.code).toBe(1214)
    expect(a.outsideReason).toBeNull()
    for (const id of [
      'all',
      'powerAssoc',
      'hasIdentity',
      'quasigroup',
      'associative',
      'monoid',
      'group',
      'v4',
    ]) {
      expect(a.activeNodeIds).toContain(id)
    }
    expect(a.activeNodeIds).not.toContain('c4')
    expect(a.activeNodeIds).not.toContain('notPowerAssoc')
    expect(a.routes.every((r) => r.reached && r.distance === 0)).toBe(true)
    expect(a.moves).toHaveLength(21)
    expect(a.moves.every((m) => m.deltaViolations >= 0)).toBe(true)
  })

  it('非結合準群 #1259 は準群に属し、1セル変更では必ず準群でなくなる', () => {
    const a = analyzeTransitions(decode4Pow7(1259), 4)
    expect(a.activeNodeIds).toContain('quasigroup')
    expect(a.activeNodeIds).toContain('nonAssocQuasigroup')
    expect(a.activeNodeIds).toContain('notPowerAssoc')
    expect(routeOf(a, 'quasigroup').reached).toBe(true)
    expect(a.moves).toHaveLength(21)
    expect(a.moves.every((m) => m.lost.includes('準群'))).toBe(true)
  })

  it('未定義や非対称の表は空間の外として理由を返し、性質の判定は続行する', () => {
    const undef = analyzeTransitions(EMPTY_GRIDS[4], 4)
    expect(undef.code).toBeNull()
    expect(undef.outsideReason).toContain('未定義セル')
    expect(undef.moves).toHaveLength(0)
    expect(undef.routes).toHaveLength(0)

    const asym = applyEdit(EMPTY_GRIDS[3], 0, 2, '+', false)
    const a3 = analyzeTransitions(asym, 3)
    expect(a3.code).toBeNull()
    expect(a3.outsideReason).toContain('非対称')
    expect(a3.nodes.find((n) => n.id === 'all')?.count).toBe(27)
  })

  it('3×3（3^3 = 27）では実数乗法固定により群・準群は存在せず、モノイドは2つ', () => {
    const a = analyzeTransitions(preset('s3-almost'), 3)
    expect(a.code).toBe(17)
    expect(a.nodes.find((n) => n.id === 'all')?.count).toBe(27)
    expect(a.nodes.find((n) => n.id === 'powerAssoc')?.count).toBe(16)
    expect(a.nodes.find((n) => n.id === 'associative')?.count).toBe(4)
    expect(a.nodes.find((n) => n.id === 'monoid')?.count).toBe(2)
    expect(a.nodes.find((n) => n.id === 'group')?.count).toBe(0)
    expect(a.nodes.find((n) => n.id === 'quasigroup')?.count).toBe(0)
    const grp = routeOf(a, 'group')
    expect(grp.possible).toBe(false)
    expect(grp.impossibleReason).toContain('位数2の元')
    expect(routeOf(a, 'monoid').distance).toBe(1)
  })

  it('3×3 の C3 プリセットは -*- = | で実数乗法を崩しているため空間の外', () => {
    const a = analyzeTransitions(preset('c3'), 3)
    expect(a.code).toBeNull()
    expect(a.outsideReason).toContain('実数乗法')
    expect(a.activeNodeIds).toContain('group')
  })
})

describe('近傍遷移と最短到達ルート', () => {
  it('4^7 の1セル変更は applyEdit の結果と decode4Pow7 が一致する', () => {
    const base = preset('cycle')
    const code = encode4Pow7(base)
    if (code === null) throw new Error('cycle は 4^7 に属する')
    const moves = getCellMoves(4, code)
    expect(moves).toHaveLength(21)
    expect(new Set(moves.map((m) => m.nextCode)).size).toBe(21)
    for (const m of moves) {
      expect(decode4Pow7(m.nextCode)).toEqual(
        applyEdit(base, m.row, m.col, m.to, true)
      )
    }
  })

  it('循環型 (#11844) からモノイドまでは2ステップで届き、最初の一手で違反が減る', () => {
    const a = analyzeTransitions(preset('cycle'), 4)
    const monoid = routeOf(a, 'monoid')
    expect(monoid.reached).toBe(false)
    expect(monoid.distance).toBe(2)
    expect(monoid.steps).toHaveLength(2)
    expect(monoid.steps[0].move.deltaViolations).toBeLessThan(0)
    expect(monoid.steps[1].move.metrics.isAssociative).toBe(true)
    expect(monoid.steps[1].move.metrics.identity).not.toBeNull()

    const group = routeOf(a, 'group')
    expect(group.distance).toBe(7)
    expect(group.steps).toHaveLength(7)
    expect(group.steps[6].move.metrics.groupKind).not.toBeNull()
  })

  it('到達済みでない目標へのルートは、全ステップで自由セルを1つずつ目標へ近づける', () => {
    for (const [size, id] of [
      [4, 'cycle'],
      [4, 'quasigroup-swap'],
      [3, 's3-almost'],
    ] as const satisfies readonly (readonly [TableSize, string])[]) {
      const a = analyzeTransitions(preset(id), size)
      if (a.code === null) throw new Error(`${id} は空間内`)
      for (const route of a.routes) {
        if (route.reached || !route.possible) continue
        let cur = a.code
        route.steps.forEach((step, i) => {
          expect(step.move.metrics.assocViolations).toBeGreaterThanOrEqual(0)
          expect(step.code).toBe(step.move.nextCode)
          expect(step.move.from).not.toBe(step.move.to)
          cur = step.code
          if (i === route.steps.length - 1) {
            expect(cur).toBe(route.targetCode)
          }
        })
        expect(findBestRoute(size, a.code, route.kind).targetCode).toBe(
          route.targetCode
        )
      }
    }
  })
})

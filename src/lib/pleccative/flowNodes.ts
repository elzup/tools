import {
  DEFAULT_SPACE_FILTER,
  type SpaceEntry,
  type SpaceFilter,
} from './space4pow7'
import type { TableMetrics } from './types'

export type FlowNodeId =
  | 'all'
  | 'powerAssoc'
  | 'notPowerAssoc'
  | 'hasIdentity'
  | 'quasigroup'
  | 'nonAssocQuasigroup'
  | 'associative'
  | 'semigroupNoId'
  | 'monoid'
  | 'monoidNotGroup'
  | 'group'
  | 'v4'
  | 'c4'

export type FlowNodeStats = {
  id: FlowNodeId
  label: string
  description: string
  count: number
  matchesCurrent: boolean
  examples: readonly SpaceEntry[]
  filter: SpaceFilter | null
}

type NodeDef = {
  id: FlowNodeId
  label: string
  description: string
  test: (m: TableMetrics) => boolean
  filter: SpaceFilter | null
}

const ANY_ASSOC = { ...DEFAULT_SPACE_FILTER, maxViolations: 64 }
const ONLY_ASSOC = { ...DEFAULT_SPACE_FILTER, maxViolations: 0 }

const NODE_DEFS: readonly NodeDef[] = [
  {
    id: 'all',
    label: '全パターン',
    description:
      '対角線対称で {+, -} の実数乗法を固定した可換マグマ全体。ここから条件を満たす方向へ絞り込みます。',
    test: () => true,
    filter: ANY_ASSOC,
  },
  {
    id: 'powerAssoc',
    label: '冪結合的',
    description:
      '同じ元の累乗 a^n が括弧の付け方によらず一意に定まる。結合的な表はすべてここに含まれる。',
    test: (m) => m.isPowerAssociative === true,
    filter: { ...ANY_ASSOC, requirePowerAssoc: true },
  },
  {
    id: 'notPowerAssoc',
    label: '非冪結合',
    description:
      '同じ元の累乗が計算順序で分裂する。結合律違反とともに最も広く分布する領域。',
    test: (m) => m.isPowerAssociative === false,
    filter: null,
  },
  {
    id: 'hasIdentity',
    label: '単位元あり',
    description:
      '全ての元 a に対して e*a = a*e = a となる e（この空間では必ず +）を持つ。非結合のものも多い。',
    test: (m) => m.identity !== null,
    filter: { ...ANY_ASSOC, requireIdentity: true },
  },
  {
    id: 'quasigroup',
    label: '準群（ラテン方格）',
    description:
      '全行・全列に全記号が1回ずつ現れる。方程式 a*x = b, y*a = b が常に一意に解ける（割り算可能）。',
    test: (m) => m.isQuasigroup,
    filter: { ...ANY_ASSOC, requireQuasigroup: true },
  },
  {
    id: 'nonAssocQuasigroup',
    label: '非結合準群',
    description:
      '割り算はできるが結合律を満たさないラテン方格。単位元を持たず、1セル変えると準群でなくなる。',
    test: (m) => m.isQuasigroup && !m.isAssociative,
    filter: null,
  },
  {
    id: 'associative',
    label: '結合的（半群）',
    description:
      '(a*b)*c = a*(b*c) が全トリプルで成り立つ。累乗や連続する掛け算の括弧を省略できる。',
    test: (m) => m.isAssociative,
    filter: { ...ONLY_ASSOC, kind: 'semigroup' },
  },
  {
    id: 'semigroupNoId',
    label: '単位元なし半群',
    description:
      '結合的だが、どの元を掛けても全元を保つ単位元が存在しない半群。',
    test: (m) => m.isAssociative && m.identity === null,
    filter: null,
  },
  {
    id: 'monoid',
    label: 'モノイド',
    description:
      '結合的で単位元を持つ。半群（結合的）と単位元ありの交差部分。零元（吸収元）を持つものも含む。',
    test: (m) => m.isAssociative && m.identity !== null,
    filter: { ...ONLY_ASSOC, kind: 'monoid' },
  },
  {
    id: 'monoidNotGroup',
    label: '非群モノイド',
    description:
      '単位元はあるが、逆元を持たない元があるため群にはならないモノイド。',
    test: (m) => m.isAssociative && m.identity !== null && m.groupKind === null,
    filter: null,
  },
  {
    id: 'group',
    label: '群',
    description:
      '結合的・単位元あり・全元に逆元あり。準群であって結合的なものは必ず群になる。',
    test: (m) => m.groupKind !== null,
    filter: { ...ONLY_ASSOC, kind: 'group' },
  },
  {
    id: 'v4',
    label: 'V4（クライン四元群）',
    description:
      '4元群のうち全元が自分自身を逆元に持つ（x² = e）もの。4^7 では #1214 のみ。',
    test: (m) => m.groupKind === 'V4',
    filter: null,
  },
  {
    id: 'c4',
    label: 'C4（4階巡回群）',
    description:
      '位数4の元を持つ巡回群。4^7 では #4542 のみで、| → - → ~ → + と4周期で回る。',
    test: (m) => m.groupKind === 'C4',
    filter: null,
  },
]

export const getFlowNodes = (
  entries: readonly SpaceEntry[],
  currentMetrics: TableMetrics
): readonly FlowNodeStats[] =>
  NODE_DEFS.map((def) => {
    const matched = entries.filter((e) => def.test(e.metrics))
    return {
      id: def.id,
      label: def.label,
      description: def.description,
      count: matched.length,
      matchesCurrent: def.test(currentMetrics),
      examples: matched.slice(0, 4),
      filter: def.filter,
    }
  })

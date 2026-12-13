import { SYMS_BY_SIZE } from './grid'
import type { Grid, GroupKind, Sym, TableMetrics, TableSize } from './types'

type Mul = (a: number, b: number) => number | null

const makeMul =
  (grid: Grid): Mul =>
  (a, b) => {
    const val = grid[a]?.[b] ?? null
    return val === null ? null : SYMS_BY_SIZE[4].indexOf(val)
  }

const checkCommutativity = (
  syms: readonly Sym[],
  mul: Mul
): { isCommutative: boolean; firstCommCounterexample: string | null } => {
  for (let a = 0; a < syms.length; a++) {
    for (let b = a + 1; b < syms.length; b++) {
      const ab = mul(a, b)
      const ba = mul(b, a)
      if (ab !== ba) {
        const fmt = (v: number | null) => (v === null ? '?' : syms[v])
        return {
          isCommutative: false,
          firstCommCounterexample: `${syms[a]}*${syms[b]}=${fmt(ab)} ≠ ${fmt(ba)}=${syms[b]}*${syms[a]}`,
        }
      }
    }
  }
  return { isCommutative: true, firstCommCounterexample: null }
}

const checkAssociativity = (
  syms: readonly Sym[],
  mul: Mul
): Pick<
  TableMetrics,
  | 'assocViolations'
  | 'definedTriples'
  | 'isAssociative'
  | 'firstAssocCounterexample'
> => {
  const n = syms.length
  let violations = 0
  let definedTriples = 0
  let first: string | null = null
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      for (let c = 0; c < n; c++) {
        const ab = mul(a, b)
        const bc = mul(b, c)
        if (ab === null || bc === null) continue
        const lhs = mul(ab, c)
        const rhs = mul(a, bc)
        if (lhs === null || rhs === null) continue
        definedTriples += 1
        if (lhs !== rhs) {
          violations += 1
          first ??= `(${syms[a]}*${syms[b]})*${syms[c]}=${syms[lhs]} ≠ ${syms[rhs]}=${syms[a]}*(${syms[b]}*${syms[c]})`
        }
      }
    }
  }
  return {
    assocViolations: violations,
    definedTriples,
    isAssociative: violations === 0,
    firstAssocCounterexample: first,
  }
}

const checkPowerAssociativity = (n: number, mul: Mul): boolean | null => {
  for (let a = 0; a < n; a++) {
    // 指数 k と添字を一致させるため pow[0] は空けて pow[1] = a から始める
    const pow: (number | null)[] = [null, a]
    for (let k = 2; k <= 2 * n + 2; k++) {
      const prev = pow[k - 1]
      pow.push(prev === null ? null : mul(prev, a))
    }
    for (let p = 1; p <= n + 1; p++) {
      for (let q = 1; q <= n + 1; q++) {
        const left = pow[p]
        const right = pow[q]
        const combined = pow[p + q]
        if (left === null || right === null || combined === null) return null
        if (mul(left, right) !== combined) return false
      }
    }
  }
  return true
}

const findIdentity = (n: number, mul: Mul): number | null => {
  for (let e = 0; e < n; e++) {
    if (
      Array.from({ length: n }, (_, a) => a).every(
        (a) => mul(e, a) === a && mul(a, e) === a
      )
    ) {
      return e
    }
  }
  return null
}

const checkQuasigroup = (n: number, mul: Mul): boolean => {
  const full = (1 << n) - 1
  for (let i = 0; i < n; i++) {
    let rowMask = 0
    let colMask = 0
    for (let j = 0; j < n; j++) {
      const r = mul(i, j)
      const c = mul(j, i)
      if (r === null || c === null) return false
      rowMask |= 1 << r
      colMask |= 1 << c
    }
    if (rowMask !== full || colMask !== full) return false
  }
  return true
}

const detectGroup = (
  size: TableSize,
  syms: readonly Sym[],
  mul: Mul,
  isAssociative: boolean,
  undefinedCount: number,
  e: number | null
): {
  groupKind: GroupKind | null
  inverses: Partial<Record<Sym, Sym | null>>
} => {
  const inverses: Partial<Record<Sym, Sym | null>> = {}
  let hasAllInverses = e !== null
  for (let a = 0; a < syms.length; a++) {
    const inv =
      e === null
        ? -1
        : syms.findIndex((_, b) => mul(a, b) === e && mul(b, a) === e)
    inverses[syms[a]] = inv >= 0 ? syms[inv] : null
    if (inv < 0) hasAllInverses = false
  }
  if (!isAssociative || undefinedCount > 0 || e === null || !hasAllInverses) {
    return { groupKind: null, inverses }
  }
  if (size === 3) return { groupKind: 'C3', inverses }
  const hasOrder4 = syms.some((_, a) => {
    const a2 = mul(a, a)
    return a2 !== null && a2 !== e && mul(a2, a2) === e
  })
  return { groupKind: hasOrder4 ? 'C4' : 'V4', inverses }
}

export const evaluateTable = (grid: Grid, size: TableSize): TableMetrics => {
  const syms = SYMS_BY_SIZE[size]
  const n = syms.length
  const mul = makeMul(grid)
  const undefinedCount = grid.flat().filter((c) => c === null).length
  const comm = checkCommutativity(syms, mul)
  const assoc = checkAssociativity(syms, mul)
  const e = findIdentity(n, mul)
  const idempotents = syms.filter((_, a) => mul(a, a) === a)
  const absorbing = syms.filter((_, z) =>
    syms.every((_, a) => mul(z, a) === z && mul(a, z) === z)
  )
  const { groupKind, inverses } = detectGroup(
    size,
    syms,
    mul,
    assoc.isAssociative,
    undefinedCount,
    e
  )
  return {
    size,
    ...comm,
    ...assoc,
    isPowerAssociative:
      undefinedCount === 0 ? checkPowerAssociativity(n, mul) : null,
    identity: e === null ? null : syms[e],
    inverses,
    idempotents,
    absorbing,
    undefinedCount,
    isQuasigroup: checkQuasigroup(n, mul),
    groupKind,
  }
}

export const GROUP_LABELS: Record<GroupKind, string> = {
  C3: 'C3（3階巡回群）',
  V4: 'V4（クライン四元群）',
  C4: 'C4（4階巡回群）',
}

export const suggestName = (m: TableMetrics): string => {
  if (m.groupKind) return GROUP_LABELS[m.groupKind]
  if (m.isQuasigroup) {
    return m.isCommutative
      ? '可換準群（ラテン方格・割算可能）'
      : '準群（ラテン方格・割算可能）'
  }
  if (m.undefinedCount > 0) {
    if (m.isAssociative) {
      return m.identity
        ? '結合的部分モノイド（未定義あり）'
        : '結合的部分半群（未定義あり）'
    }
    return '未定義を含むマグマ'
  }
  if (m.isAssociative) {
    const base = m.identity ? 'モノイド' : '半群'
    return m.isCommutative ? `可換${base}` : base
  }
  return m.isCommutative ? '可換マグマ（非結合）' : 'マグマ（非結合・非可換）'
}

export const summarizeMetrics = (m: TableMetrics): string => {
  if (m.groupKind) {
    const inv = Object.entries(m.inverses)
      .map(([k, v]) => `${k}⁻¹=${v}`)
      .join(', ')
    return `${GROUP_LABELS[m.groupKind]}。単位元 ${m.identity}、逆元: ${inv}`
  }
  const parts: string[] = [
    m.isCommutative ? '可換' : `非可換（例: ${m.firstCommCounterexample}）`,
    m.isAssociative
      ? m.undefinedCount > 0
        ? `定義域内で結合的（${m.definedTriples}/${m.definedTriples}）`
        : '結合的（0違反）'
      : `非結合（${m.assocViolations}/${m.definedTriples}違反）`,
  ]
  if (m.isQuasigroup) parts.push('ラテン方格＝準群（割算可能）')
  if (m.isPowerAssociative !== null) {
    parts.push(
      m.isPowerAssociative ? '冪結合的' : '非冪結合（累乗が括弧で分裂）'
    )
  }
  parts.push(m.identity === null ? '単位元なし' : `単位元 ${m.identity}`)
  if (m.idempotents.length > 0)
    parts.push(`冪等元: ${m.idempotents.join(', ')}`)
  if (m.absorbing.length > 0) parts.push(`吸収元: ${m.absorbing.join(', ')}`)
  if (m.undefinedCount > 0) parts.push(`未定義 ${m.undefinedCount} セル`)
  return parts.join('。')
}

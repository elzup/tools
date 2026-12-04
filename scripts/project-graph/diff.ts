import type { ChangeStatus, EdgeInfo, Extraction, FnInfo } from './types.ts'

export type EdgeStatus = 'same' | 'added' | 'removed'

export type FnDiff = {
  status: Map<string, ChangeStatus>
  movedFrom: Map<string, string>
  removed: FnInfo[]
  edges: Array<EdgeInfo & { status: EdgeStatus }>
}

const edgeKey = (from: string, to: string) => `${from}\n${to}`

const groupBy = <T>(items: T[], keyOf: (item: T) => string) =>
  items.reduce((map, item) => {
    const key = keyOf(item)
    return map.set(key, [...(map.get(key) ?? []), item])
  }, new Map<string, T[]>())

// head に無い base の関数と、base に無い head の関数を対応づける。
// 本体が同じなら移動・改名、名前が同じで相手が 1 つに決まるなら移動 (本体も変更) とみなす
const matchMoves = (added: FnInfo[], gone: FnInfo[]) => {
  const movedFrom = new Map<string, string>()
  const taken = new Set<string>()
  const pick = (
    candidates: FnInfo[] | undefined,
    mustBeUnique: boolean
  ): FnInfo | undefined => {
    const free = (candidates ?? []).filter((fn) => !taken.has(fn.id))
    if (mustBeUnique && free.length !== 1) return undefined
    return free[0]
  }
  const byBody = groupBy(gone, (fn) => fn.bodyHash)
  const byName = groupBy(gone, (fn) => fn.name)
  for (const fn of added) {
    const match = pick(byBody.get(fn.bodyHash), false)
    if (match) {
      movedFrom.set(fn.id, match.id)
      taken.add(match.id)
    }
  }
  for (const fn of added) {
    if (movedFrom.has(fn.id) || fn.kind === 'module') continue
    const match = pick(byName.get(fn.name), true)
    if (match) {
      movedFrom.set(fn.id, match.id)
      taken.add(match.id)
    }
  }
  return { movedFrom, removed: gone.filter((fn) => !taken.has(fn.id)) }
}

const statusOf = (fn: FnInfo, before: FnInfo | undefined): ChangeStatus => {
  if (!before) return 'added'
  if (before.sigHash !== fn.sigHash) return 'signature'
  if (before.bodyHash !== fn.bodyHash) return 'modified'
  return 'same'
}

export const diffExtractions = (base: Extraction, head: Extraction): FnDiff => {
  const baseById = new Map(base.functions.map((fn) => [fn.id, fn]))
  const headIds = new Set(head.functions.map((fn) => fn.id))
  const added = head.functions.filter((fn) => !baseById.has(fn.id))
  const gone = base.functions.filter((fn) => !headIds.has(fn.id))
  const { movedFrom, removed } = matchMoves(added, gone)

  const status = new Map<string, ChangeStatus>(
    head.functions.map((fn) => [
      fn.id,
      movedFrom.has(fn.id) ? 'moved' : statusOf(fn, baseById.get(fn.id)),
    ])
  )

  // base 側の辺を head の id に読み替えてから比べる (移動した関数の辺を消えた扱いにしない)
  const renamed = new Map([...movedFrom].map(([to, from]) => [from, to]))
  const toHeadId = (id: string) => renamed.get(id) ?? id
  const baseEdges = base.edges.map((edge) => ({
    ...edge,
    from: toHeadId(edge.from),
    to: toHeadId(edge.to),
  }))
  const baseKeys = new Set(baseEdges.map((e) => edgeKey(e.from, e.to)))
  const headKeys = new Set(head.edges.map((e) => edgeKey(e.from, e.to)))
  const known = new Set([...headIds, ...removed.map((fn) => fn.id)])

  const edges = [
    ...head.edges.map((edge) => ({
      ...edge,
      status: (baseKeys.has(edgeKey(edge.from, edge.to))
        ? 'same'
        : 'added') as EdgeStatus,
    })),
    ...baseEdges
      .filter((e) => !headKeys.has(edgeKey(e.from, e.to)))
      .filter((e) => known.has(e.from) && known.has(e.to))
      .map((edge) => ({ ...edge, status: 'removed' as EdgeStatus })),
  ]
  return { status, movedFrom, removed, edges }
}

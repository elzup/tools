// graph.json (scripts/project-graph/main.ts の出力) から、描画用の木構造と隣接リストを作る

export const EDGE_SAME = 0
export const EDGE_ADDED = 1
export const EDGE_REMOVED = 2

const byName = (a, b) => a.localeCompare(b)

const groupBy = (items, keyOf) =>
  items.reduce((map, item) => {
    const key = keyOf(item)
    return map.set(key, [...(map.get(key) ?? []), item])
  }, new Map())

const relativeSegments = (path, srcDir) => {
  const prefix = srcDir ? `${srcDir}/` : ''
  const rel =
    prefix && path.startsWith(prefix) ? path.slice(prefix.length) : path
  return rel.split('/')
}

// 配置の順序はパス名と行番号だけで決まる。関数が増減しても他の関数の並び順は変わらないので、
// コミット間で見比べても位置の記憶が保たれる (force-directed を使わない理由)
const groupNode = (name, entries) => {
  const isFileLevel = (entry) => entry.rest.length === 1
  const dirs = [
    ...groupBy(
      entries.filter((e) => !isFileLevel(e)),
      (e) => e.rest[0]
    ),
  ]
    .sort(([a], [b]) => byName(a, b))
    .map(([dirName, group]) =>
      groupNode(
        dirName,
        group.map((e) => ({ fn: e.fn, rest: e.rest.slice(1) }))
      )
    )
  const files = [...groupBy(entries.filter(isFileLevel), (e) => e.rest[0])]
    .sort(([a], [b]) => byName(a, b))
    .map(([fileName, group]) => ({
      name: fileName,
      type: 'file',
      children: group
        .map((e) => e.fn)
        .sort((a, b) => a.line - b.line)
        .map((fn) => ({
          name: fn.name,
          type: 'fn',
          fnIndex: fn.index,
          children: [],
        })),
    }))
  return { name, type: 'dir', children: [...dirs, ...files] }
}

// 入れ子の木を、nid (DFS 順の通し番号) で引ける平らな配列にする
const flatten = (root) => {
  const nodes = []
  const visit = (node, parent, depth) => {
    const nid = nodes.length
    const entry = {
      nid,
      name: node.name,
      type: node.type,
      parent,
      depth,
      fnIndex: node.fnIndex ?? -1,
      children: [],
    }
    nodes.push(entry)
    const childIds = node.children.map((child) => visit(child, nid, depth + 1))
    nodes[nid] = { ...entry, children: childIds }
    return nid
  }
  visit(root, -1, 0)
  return nodes
}

const ancestorsOf = (nodes, nid) => {
  const chain = []
  for (let cur = nid; cur !== -1; cur = nodes[cur].parent) chain.push(cur)
  return chain
}

// 階層的エッジバンドル用に、葉から共通の祖先を経由して相手の葉へ至る木の上の経路を作る
const treePath = (nodes, fromNid, toNid) => {
  const up = ancestorsOf(nodes, fromNid)
  const down = ancestorsOf(nodes, toNid)
  const downSet = new Set(down)
  const lcaIndex = up.findIndex((nid) => downSet.has(nid))
  const lca = up[lcaIndex]
  const tail = down.slice(0, down.indexOf(lca)).reverse()
  return Int32Array.from([...up.slice(0, lcaIndex + 1), ...tail])
}

const rankOf = (values) => {
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])
  const ranks = new Float32Array(values.length)
  const last = Math.max(order.length - 1, 1)
  order.forEach(([, i], pos) => {
    ranks[i] = pos / last
  })
  return ranks
}

export const buildModel = (data) => {
  const fns = data.fns.map((fn, index) => ({
    ...fn,
    index,
    path: data.files[fn.file],
  }))
  const edges = data.edges.map(([from, to, kind, count, status]) => ({
    from,
    to,
    kind,
    count,
    status,
  }))
  const outgoing = groupBy(edges, (e) => e.from)
  const incoming = groupBy(edges, (e) => e.to)
  const live = (list) =>
    (list ?? []).filter((e) => e.status !== EDGE_REMOVED).length

  const root = groupNode(
    data.srcDir ?? '',
    fns.map((fn) => ({ fn, rest: relativeSegments(fn.path, data.srcDir) }))
  )
  const nodes = flatten(root)
  const leafNid = new Int32Array(fns.length)
  nodes
    .filter((n) => n.type === 'fn')
    .forEach((n) => {
      leafNid[n.fnIndex] = n.nid
    })
  const maxDepth = Math.max(...nodes.map((n) => n.depth))

  return {
    meta: {
      repo: data.repo,
      head: data.head,
      base: data.base,
      srcDir: data.srcDir,
    },
    fns,
    edges,
    outgoing: fns.map((fn) => outgoing.get(fn.index) ?? []),
    incoming: fns.map((fn) => incoming.get(fn.index) ?? []),
    fanIn: fns.map((fn) => live(incoming.get(fn.index))),
    fanOut: fns.map((fn) => live(outgoing.get(fn.index))),
    bornRank: rankOf(fns.map((fn) => fn.born)),
    nodes,
    leafNid,
    leafOrder: nodes.filter((n) => n.type === 'fn').map((n) => n.nid),
    // 根を中心 (0)、葉を外周 (1) とした半径。内側の節点は深さに比例させる
    radiusNorm: Float32Array.from(nodes, (n) =>
      n.type === 'fn' ? 1 : (n.depth / maxDepth) * 0.92
    ),
    edgePaths: edges.map((e) =>
      treePath(nodes, leafNid[e.from], leafNid[e.to])
    ),
  }
}

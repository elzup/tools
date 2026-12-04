export type FnKind = 'function' | 'component' | 'hook' | 'method' | 'module'

export type Effect =
  | 'async'
  | 'dom'
  | 'storage'
  | 'net'
  | 'console'
  | 'state'
  | 'mutate'
  | 'nondet'

export type LineRange = [start: number, end: number]

export type FnInfo = {
  id: string
  file: string
  name: string
  kind: FnKind
  line: number
  endLine: number
  loc: number
  complexity: number
  params: number
  exported: boolean
  recursive: boolean
  effects: Effect[]
  bodyHash: string
  sigHash: string
  ranges: LineRange[]
}

export type EdgeKind = 'call' | 'ref'

export type EdgeInfo = {
  from: string
  to: string
  kind: EdgeKind
  count: number
}

export type Extraction = {
  functions: FnInfo[]
  edges: EdgeInfo[]
  tested: Set<string>
}

export type ChangeStatus =
  | 'same'
  | 'added'
  | 'modified'
  | 'signature'
  | 'moved'
  | 'removed'

export type History = { born: number; modified: number; commits: number }

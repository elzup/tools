import ts from 'typescript'
import type { Effect, EdgeKind } from './types.ts'

export type Resolver = (node: ts.Node) => string | undefined

export type UnitAnalysis = {
  refs: Map<string, { kind: EdgeKind; count: number }>
  effects: Set<Effect>
  complexity: number
  hasJsx: boolean
  isAsync: boolean
}

const IDENTIFIER_EFFECTS = new Map<string, Effect>(
  Object.entries({
    document: 'dom',
    window: 'dom',
    navigator: 'dom',
    requestAnimationFrame: 'dom',
    getContext: 'dom',
    addEventListener: 'dom',
    localStorage: 'storage',
    sessionStorage: 'storage',
    indexedDB: 'storage',
    fetch: 'net',
    XMLHttpRequest: 'net',
    WebSocket: 'net',
    EventSource: 'net',
    console: 'console',
    setTimeout: 'async',
    setInterval: 'async',
    queueMicrotask: 'async',
    useState: 'state',
    useReducer: 'state',
    dispatch: 'state',
  } satisfies Record<string, Effect>)
)

const NONDETERMINISTIC = new Set([
  'Math.random',
  'Date.now',
  'performance.now',
  'crypto.randomUUID',
  'crypto.getRandomValues',
])

const MUTATING_METHODS = new Set([
  'push',
  'pop',
  'shift',
  'unshift',
  'splice',
  'sort',
  'reverse',
  'fill',
  'copyWithin',
])

const DECISION_KINDS = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ConditionalExpression,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.CatchClause,
])

const LOGICAL_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
])

const isDecisionPoint = (node: ts.Node) =>
  DECISION_KINDS.has(node.kind) ||
  (ts.isBinaryExpression(node) &&
    LOGICAL_OPERATORS.has(node.operatorToken.kind))

const isPropertyTarget = (node: ts.Node) =>
  ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)

const isMutation = (node: ts.Node): boolean => {
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind
    const isAssignment =
      op >= ts.SyntaxKind.FirstAssignment && op <= ts.SyntaxKind.LastAssignment
    return isAssignment && isPropertyTarget(node.left)
  }
  if (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) {
    const op = node.operator
    const isStep =
      op === ts.SyntaxKind.PlusPlusToken || op === ts.SyntaxKind.MinusMinusToken
    return isStep && isPropertyTarget(node.operand)
  }
  if (ts.isDeleteExpression(node)) return true
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    MUTATING_METHODS.has(node.expression.name.text)
  )
}

const effectOf = (node: ts.Node): Effect | undefined => {
  if (ts.isAwaitExpression(node)) return 'async'
  if (isMutation(node)) return 'mutate'
  if (ts.isPropertyAccessExpression(node)) {
    if (NONDETERMINISTIC.has(node.getText())) return 'nondet'
    if (node.name.text === 'then') return 'async'
  }
  if (
    ts.isNewExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'Date' &&
    (node.arguments?.length ?? 0) === 0
  )
    return 'nondet'
  if (ts.isIdentifier(node)) {
    if (/^set[A-Z]/.test(node.text) && ts.isCallExpression(node.parent))
      return 'state'
    return IDENTIFIER_EFFECTS.get(node.text)
  }
  return undefined
}

const DECLARATION_PARENTS = new Set([
  ts.SyntaxKind.VariableDeclaration,
  ts.SyntaxKind.Parameter,
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.FunctionExpression,
  ts.SyntaxKind.ClassDeclaration,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.PropertyDeclaration,
  ts.SyntaxKind.PropertyAssignment,
  ts.SyntaxKind.BindingElement,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.JsxAttribute,
  ts.SyntaxKind.LabeledStatement,
])

const isDeclarationName = (id: ts.Identifier) =>
  DECLARATION_PARENTS.has(id.parent.kind) &&
  (id.parent as ts.NamedDeclaration).name === id

const isCallee = (id: ts.Identifier): boolean => {
  const parent = id.parent
  if (ts.isCallExpression(parent) || ts.isNewExpression(parent))
    return parent.expression === id
  if (ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent))
    return parent.tagName === id
  if (ts.isPropertyAccessExpression(parent) && parent.name === id) {
    const grand = parent.parent
    return ts.isCallExpression(grand) && grand.expression === parent
  }
  return false
}

const isDynamicImport = (node: ts.Node): node is ts.CallExpression =>
  ts.isCallExpression(node) &&
  node.expression.kind === ts.SyntaxKind.ImportKeyword

export const analyzeUnit = (
  roots: ts.Node[],
  resolve: Resolver
): UnitAnalysis => {
  const refs: UnitAnalysis['refs'] = new Map()
  const effects = new Set<Effect>()
  const state = { complexity: 1, hasJsx: false, isAsync: false }

  const addRef = (target: string | undefined, kind: EdgeKind) => {
    if (!target) return
    const prev = refs.get(target)
    // 同じ相手を call と ref の両方で使っていれば call を優先する
    const merged = prev?.kind === 'call' ? 'call' : kind
    refs.set(target, { kind: merged, count: (prev?.count ?? 0) + 1 })
  }

  const visit = (node: ts.Node): void => {
    if (ts.isTypeNode(node) || ts.isJsxClosingElement(node)) return
    if (isDecisionPoint(node)) state.complexity += 1
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node))
      state.hasJsx = true
    if (ts.isJsxFragment(node)) state.hasJsx = true
    const effect = effectOf(node)
    if (effect) effects.add(effect)
    if (ts.isIdentifier(node) && !isDeclarationName(node))
      addRef(resolve(node), isCallee(node) ? 'call' : 'ref')
    if (isDynamicImport(node) && node.arguments[0])
      addRef(resolve(node.arguments[0]), 'ref')
    ts.forEachChild(node, visit)
  }
  roots.forEach(visit)

  const firstRoot = roots[0]
  const fnNode =
    firstRoot && ts.isFunctionLike(firstRoot) ? firstRoot : undefined
  const isAsyncFn =
    fnNode !== undefined &&
    ts.canHaveModifiers(fnNode) &&
    (ts.getModifiers(fnNode) ?? []).some(
      (m) => m.kind === ts.SyntaxKind.AsyncKeyword
    )
  if (isAsyncFn) effects.add('async')
  return {
    refs,
    effects,
    complexity: state.complexity,
    hasJsx: state.hasJsx,
    isAsync: effects.has('async'),
  }
}

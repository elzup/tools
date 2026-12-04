import ts from 'typescript'
import type { FnKind, LineRange } from './types.ts'

export type FnLike =
  | ts.FunctionDeclaration
  | ts.ArrowFunction
  | ts.FunctionExpression
  | ts.MethodDeclaration
  | ts.ConstructorDeclaration
  | ts.GetAccessorDeclaration
  | ts.SetAccessorDeclaration

// 関数 1 つ分の解析単位。ノードはファイル直下の宣言とクラスのメンバーに限る。
// 関数内のクロージャ (handler, useCallback 等) は外側の関数に含める
// (内側まで別ノードにすると React コンポーネント 1 つが数十ノードに割れて肥大化するため)
export type Unit = {
  id: string
  name: string
  file: string
  kind: Exclude<FnKind, 'component' | 'hook' | 'function'> | 'plain'
  fn: FnLike | undefined
  walkRoots: ts.Node[]
  ranges: LineRange[]
  exported: boolean
}

export type FileUnits = {
  units: Unit[]
  declToId: Map<ts.Node, string>
  aliasDecls: Map<ts.Node, ts.Identifier>
}

// 関数を包んで返すだけの HOC。これの引数に直接書かれた関数は、代入先の名前の関数として扱う
const FN_WRAPPERS = new Set([
  'memo',
  'forwardRef',
  'dynamic',
  'lazy',
  'observer',
  'debounce',
  'throttle',
])

const unwrapExpr = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ||
  ts.isAsExpression(node) ||
  ts.isSatisfiesExpression(node) ||
  ts.isTypeAssertionExpression(node) ||
  ts.isNonNullExpression(node)
    ? unwrapExpr(node.expression)
    : node

const isFnExpr = (
  node: ts.Node
): node is ts.ArrowFunction | ts.FunctionExpression =>
  ts.isArrowFunction(node) || ts.isFunctionExpression(node)

const calleeName = (call: ts.CallExpression): string | undefined => {
  const callee = call.expression
  if (ts.isIdentifier(callee)) return callee.text
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text
  return undefined
}

const fnOfInitializer = (
  expr: ts.Expression,
  depth = 0
): ts.ArrowFunction | ts.FunctionExpression | undefined => {
  const inner = unwrapExpr(expr)
  if (isFnExpr(inner)) return inner
  const maxWrapperDepth = 2
  if (
    depth >= maxWrapperDepth ||
    !ts.isCallExpression(inner) ||
    !FN_WRAPPERS.has(calleeName(inner) ?? '')
  )
    return undefined
  for (const arg of inner.arguments) {
    const found = fnOfInitializer(arg, depth + 1)
    if (found) return found
  }
  return undefined
}

// const Foo = Bar / memo(Bar) / export default Bar のように別の関数を指すだけの式なら、その識別子を返す
const aliasTargetOf = (expr: ts.Expression): ts.Identifier | undefined => {
  const inner = unwrapExpr(expr)
  if (ts.isIdentifier(inner)) return inner
  if (!ts.isCallExpression(inner) || !FN_WRAPPERS.has(calleeName(inner) ?? ''))
    return undefined
  const first = inner.arguments[0]
  return first ? aliasTargetOf(first) : undefined
}

const hasExportModifier = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node) ?? []).some(
    (m) => m.kind === ts.SyntaxKind.ExportKeyword
  )

const lineRange = (sf: ts.SourceFile, node: ts.Node): LineRange => [
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
  sf.getLineAndCharacterOfPosition(node.getEnd()).line + 1,
]

const SKIPPED_STATEMENTS = new Set([
  ts.SyntaxKind.ImportDeclaration,
  ts.SyntaxKind.ImportEqualsDeclaration,
  ts.SyntaxKind.InterfaceDeclaration,
  ts.SyntaxKind.TypeAliasDeclaration,
])

type Draft = Omit<Unit, 'id' | 'file'> & { decl: ts.Node }

const classDrafts = (sf: ts.SourceFile, cls: ts.ClassDeclaration) => {
  const className = cls.name?.text ?? 'default'
  const exported = hasExportModifier(cls)
  const drafts: Draft[] = []
  const leftovers: ts.Node[] = []
  for (const member of cls.members) {
    const isMethodLike =
      ts.isMethodDeclaration(member) ||
      ts.isConstructorDeclaration(member) ||
      ts.isGetAccessor(member) ||
      ts.isSetAccessor(member)
    if (isMethodLike && member.body) {
      const memberName = ts.isConstructorDeclaration(member)
        ? 'constructor'
        : member.name.getText(sf)
      drafts.push({
        name: `${className}.${memberName}`,
        kind: 'method',
        fn: member,
        decl: member,
        walkRoots: [member],
        ranges: [lineRange(sf, member)],
        exported,
      })
      continue
    }
    const init = ts.isPropertyDeclaration(member) ? member.initializer : null
    const fn = init ? fnOfInitializer(init) : undefined
    if (init && fn) {
      drafts.push({
        name: `${className}.${member.name?.getText(sf)}`,
        kind: 'method',
        fn,
        decl: member,
        walkRoots: [init],
        ranges: [lineRange(sf, member)],
        exported,
      })
    } else if (init) leftovers.push(init)
  }
  return { drafts, leftovers }
}

const variableDrafts = (
  sf: ts.SourceFile,
  st: ts.VariableStatement,
  aliasDecls: Map<ts.Node, ts.Identifier>
) => {
  const exported = hasExportModifier(st)
  const drafts: Draft[] = []
  const leftovers: ts.Node[] = []
  const decls = st.declarationList.declarations
  for (const decl of decls) {
    const init = decl.initializer
    if (!init) continue
    const fn = fnOfInitializer(init)
    if (fn && ts.isIdentifier(decl.name)) {
      drafts.push({
        name: decl.name.text,
        kind: 'plain',
        fn,
        decl,
        walkRoots: [init],
        ranges: [lineRange(sf, decls.length === 1 ? st : decl)],
        exported,
      })
      continue
    }
    const aliasTarget = aliasTargetOf(init)
    if (aliasTarget) aliasDecls.set(decl, aliasTarget)
    else leftovers.push(init)
  }
  return { drafts, leftovers }
}

const statementDrafts = (
  sf: ts.SourceFile,
  st: ts.Statement,
  aliasDecls: Map<ts.Node, ts.Identifier>
): { drafts: Draft[]; leftovers: ts.Node[] } => {
  if (ts.isFunctionDeclaration(st)) {
    if (!st.body) return { drafts: [], leftovers: [] }
    const draft: Draft = {
      name: st.name?.text ?? 'default',
      kind: 'plain',
      fn: st,
      decl: st,
      walkRoots: [st],
      ranges: [lineRange(sf, st)],
      exported: hasExportModifier(st),
    }
    return { drafts: [draft], leftovers: [] }
  }
  if (ts.isVariableStatement(st)) return variableDrafts(sf, st, aliasDecls)
  if (ts.isClassDeclaration(st)) return classDrafts(sf, st)
  if (ts.isExportAssignment(st)) {
    const fn = fnOfInitializer(st.expression)
    if (!fn) {
      const aliasTarget = aliasTargetOf(st.expression)
      if (aliasTarget) aliasDecls.set(st, aliasTarget)
      return { drafts: [], leftovers: aliasTarget ? [] : [st.expression] }
    }
    const draft: Draft = {
      name: 'default',
      kind: 'plain',
      fn,
      decl: st,
      walkRoots: [st.expression],
      ranges: [lineRange(sf, st)],
      exported: true,
    }
    return { drafts: [draft], leftovers: [] }
  }
  return { drafts: [], leftovers: [st] }
}

export const MODULE_UNIT_NAME = '(module)'

export const collectFileUnits = (
  sf: ts.SourceFile,
  file: string
): FileUnits => {
  const declToId = new Map<ts.Node, string>()
  const aliasDecls = new Map<ts.Node, ts.Identifier>()
  const usedIds = new Set<string>()
  const units: Unit[] = []
  const moduleRoots: ts.Node[] = []

  const register = (draft: Draft) => {
    const base = `${file}#${draft.name}`
    const id = usedIds.has(base) ? `${base}@${draft.ranges[0][0]}` : base
    usedIds.add(id)
    declToId.set(draft.decl, id)
    const { decl: _decl, ...rest } = draft
    units.push({ ...rest, id, file })
  }

  for (const st of sf.statements) {
    if (SKIPPED_STATEMENTS.has(st.kind)) continue
    const { drafts, leftovers } = statementDrafts(sf, st, aliasDecls)
    drafts.forEach(register)
    moduleRoots.push(...leftovers)
  }

  // ファイル直下で実行される式 (定数の初期化など) からの参照は 1 ファイル 1 つの擬似ノードにまとめる
  if (moduleRoots.length > 0) {
    units.push({
      id: `${file}#${MODULE_UNIT_NAME}`,
      name: MODULE_UNIT_NAME,
      file,
      kind: 'module',
      fn: undefined,
      walkRoots: moduleRoots,
      ranges: moduleRoots.map((node) => lineRange(sf, node)),
      exported: false,
    })
  }
  return { units, declToId, aliasDecls }
}

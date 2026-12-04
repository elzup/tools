import { createHash } from 'node:crypto'
import path from 'node:path'
import ts from 'typescript'
import { analyzeUnit } from './analyze.ts'
import { collectFileUnits, type FnLike, type Unit } from './units.ts'
import type { EdgeInfo, Extraction, FnInfo, FnKind } from './types.ts'

const TEST_FILE = /(^|\/)__tests__\/|\.(test|spec)\.tsx?$/

const shortHash = (text: string) =>
  createHash('sha1')
    .update(text.replace(/\s+/g, ' '))
    .digest('hex')
    .slice(0, 10)

const listSources = (root: string, srcDir: string) =>
  ts.sys
    .readDirectory(
      path.join(root, srcDir),
      ['.ts', '.tsx'],
      ['**/node_modules/**']
    )
    .filter((file) => !file.endsWith('.d.ts'))

const createProgram = (root: string, files: string[]) => {
  const configPath = path.join(root, 'tsconfig.json')
  const config = ts.sys.fileExists(configPath)
    ? ts.readConfigFile(configPath, ts.sys.readFile).config
    : {}
  const parsed = ts.parseJsonConfigFileContent(config ?? {}, ts.sys, root)
  return ts.createProgram(files, {
    ...parsed.options,
    noEmit: true,
    incremental: false,
  })
}

// 本体の比較用。名前を含めないので、改名・移動しても同じ値になる
const bodyHashOf = (unit: Unit) =>
  shortHash(
    unit.fn?.body?.getText() ?? unit.walkRoots.map((n) => n.getText()).join()
  )

const signatureOf = (fn: FnLike | undefined, exported: boolean) => {
  if (!fn) return ''
  const params = fn.parameters.map((p) => p.getText()).join(',')
  const typeParams = fn.typeParameters?.map((t) => t.getText()).join(',')
  const isAsync = (ts.getModifiers(fn) ?? []).some(
    (m) => m.kind === ts.SyntaxKind.AsyncKeyword
  )
  return shortHash(
    [params, typeParams, fn.type?.getText(), isAsync, exported].join('|')
  )
}

const kindOf = (unit: Unit, hasJsx: boolean): FnKind => {
  if (unit.kind === 'method' || unit.kind === 'module') return unit.kind
  const shortName = unit.name
  if (/^use[A-Z0-9]/.test(shortName)) return 'hook'
  const looksLikeComponent = /^[A-Z]/.test(shortName) || shortName === 'default'
  return looksLikeComponent && hasJsx ? 'component' : 'function'
}

const makeResolver = (
  checker: ts.TypeChecker,
  declToId: Map<ts.Node, string>,
  aliasDecls: Map<ts.Node, ts.Identifier>
) => {
  const cache = new Map<ts.Symbol, string | null>()
  const maxAliasDepth = 4

  const fromSymbol = (sym: ts.Symbol, depth: number): string | undefined => {
    const cached = cache.get(sym)
    if (cached !== undefined) return cached ?? undefined
    const target =
      sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym
    const found = (target.declarations ?? [])
      .map((decl) => fromDecl(decl, depth))
      .find((id) => id !== undefined)
    cache.set(sym, found ?? null)
    return found
  }

  const fromDecl = (decl: ts.Node, depth: number): string | undefined => {
    const id = declToId.get(decl)
    if (id) return id
    // クラスを new した参照は constructor に繋ぐ
    if (ts.isClassDeclaration(decl)) {
      const ctor = decl.members.find(ts.isConstructorDeclaration)
      return ctor ? declToId.get(ctor) : undefined
    }
    const aliasTarget = aliasDecls.get(decl)
    if (!aliasTarget || depth >= maxAliasDepth) return undefined
    const sym = checker.getSymbolAtLocation(aliasTarget)
    return sym ? fromSymbol(sym, depth + 1) : undefined
  }

  return (node: ts.Node): string | undefined => {
    if (ts.isStringLiteral(node)) {
      // import('./Foo') は Foo モジュールの default export を指す
      const moduleSym = checker.getSymbolAtLocation(node)
      const defaultSym =
        moduleSym && checker.tryGetMemberInModuleExports('default', moduleSym)
      return defaultSym ? fromSymbol(defaultSym, 0) : undefined
    }
    const parent = node.parent
    const sym =
      ts.isShorthandPropertyAssignment(parent) && parent.name === node
        ? checker.getShorthandAssignmentValueSymbol(parent)
        : checker.getSymbolAtLocation(node)
    return sym ? fromSymbol(sym, 0) : undefined
  }
}

export const extract = (root: string, srcDir: string): Extraction => {
  const program = createProgram(root, listSources(root, srcDir))
  const checker = program.getTypeChecker()
  const declToId = new Map<ts.Node, string>()
  const aliasDecls = new Map<ts.Node, ts.Identifier>()
  const fileUnits: Array<{
    sf: ts.SourceFile
    units: Unit[]
    isTest: boolean
  }> = []

  for (const sf of program.getSourceFiles()) {
    if (sf.isDeclarationFile || sf.fileName.includes('/node_modules/')) continue
    const rel = path.relative(root, sf.fileName)
    const collected = collectFileUnits(sf, rel)
    for (const [decl, id] of collected.declToId) declToId.set(decl, id)
    for (const [decl, id] of collected.aliasDecls) aliasDecls.set(decl, id)
    fileUnits.push({ sf, units: collected.units, isTest: TEST_FILE.test(rel) })
  }

  const resolve = makeResolver(checker, declToId, aliasDecls)
  const functions: FnInfo[] = []
  const edges: EdgeInfo[] = []
  const tested = new Set<string>()

  for (const { units, isTest } of fileUnits) {
    for (const unit of units) {
      const analysis = analyzeUnit(unit.walkRoots, resolve)
      if (isTest) {
        for (const target of analysis.refs.keys()) tested.add(target)
        continue
      }
      // 擬似ノード (module) は他の関数を参照しているときだけ残す
      if (unit.kind === 'module' && analysis.refs.size === 0) continue
      const recursive = analysis.refs.has(unit.id)
      analysis.refs.forEach((ref, target) => {
        if (target !== unit.id)
          edges.push({ from: unit.id, to: target, ...ref })
      })
      const loc = unit.ranges.reduce((sum, [s, e]) => sum + e - s + 1, 0)
      functions.push({
        id: unit.id,
        file: unit.file,
        name: unit.name,
        kind: kindOf(unit, analysis.hasJsx),
        line: unit.ranges[0][0],
        endLine: unit.ranges[unit.ranges.length - 1][1],
        loc,
        complexity: analysis.complexity,
        params: unit.fn?.parameters.length ?? 0,
        exported: unit.exported,
        recursive,
        effects: [...analysis.effects].sort(),
        bodyHash: bodyHashOf(unit),
        sigHash: signatureOf(unit.fn, unit.exported),
        ranges: unit.ranges,
      })
    }
  }

  // テストファイル内のヘルパーなど、ノードとして出力しない相手への辺は落とす
  const ids = new Set(functions.map((fn) => fn.id))
  return {
    functions,
    edges: edges.filter((edge) => ids.has(edge.to)),
    tested,
  }
}

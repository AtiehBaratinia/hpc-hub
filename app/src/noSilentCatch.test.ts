// No error swallowed without a word: a `catch` that does nothing (an empty block, or only a return of a constant)
// and a `.catch(() => {})` / `.catch(() => null)` must say why it is silent, with a `// quiet: <why>` comment on its
// line or inside it. Otherwise it logs or shows the error. 2026-12-06: a friend's VPN and SSH kept dropping on
// Windows and nothing anywhere said why, as the errors that explained it were swallowed.
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'],
  { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const RULE = 'A catch that swallows the error silently. Log it or show it to the user; if silence is truly right, '
  + 'mark it on its line or inside it: // quiet: <why>'

// What a catch may hold and still do nothing: a constant, undefined, void 0, an empty [] or {}.
const nothingValue = (e: ts.Expression | undefined): boolean => {
  if (!e) return true
  while (ts.isParenthesizedExpression(e)) e = e.expression
  if (ts.isVoidExpression(e)) return ts.isLiteralExpression(e.expression)
  if (ts.isIdentifier(e)) return e.text === 'undefined'
  if (ts.isArrayLiteralExpression(e)) return e.elements.length === 0
  if (ts.isObjectLiteralExpression(e)) return e.properties.length === 0
  return ts.isLiteralExpression(e) || [ts.SyntaxKind.NullKeyword, ts.SyntaxKind.TrueKeyword,
    ts.SyntaxKind.FalseKeyword].includes(e.kind)
}

const nothingStatement = (s: ts.Statement): boolean =>
  ts.isEmptyStatement(s) || ts.isContinueStatement(s) || ts.isBreakStatement(s)
  || (ts.isReturnStatement(s) && nothingValue(s.expression))
  || (ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression))

const nothingBlock = (b: ts.Block) => b.statements.every(nothingStatement)

const nothingHandler = (fn: ts.Expression | undefined): boolean => {
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return false
  return ts.isBlock(fn.body) ? nothingBlock(fn.body) : nothingValue(fn.body)
}

const QUIET = /\/[/*]\s*quiet:/

/** The 1-based line of each catch that swallows its error with no `// quiet:` mark. */
export function silentCatches(source: string, name = 'snippet.tsx'): number[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true,
    name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const lines = source.split('\n')
  const lineOf = (pos: number) => file.getLineAndCharacterOfPosition(pos).line
  const found: number[] = []
  const check = (from: number, to: number) => {
    const first = lineOf(from)
    if (!QUIET.test(lines.slice(first, lineOf(to) + 1).join('\n'))) found.push(first + 1)
  }
  const visit = (node: ts.Node) => {
    if (ts.isCatchClause(node) && nothingBlock(node.block)) check(node.getStart(file), node.getEnd())
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.name.text === 'catch' && nothingHandler(node.arguments[0])) {
      check(node.expression.name.getStart(file), node.getEnd())
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found.sort((a, b) => a - b)
}

const offenders = () => Object.entries(sources).flatMap(([path, src]) =>
  silentCatches(src, path).map((line) => `app/src/${path.slice(2)}:${line}`))

// The ones left when this guard came in (2026-12-06): the count may only go down. Lower it as they are fixed.
const LEFT = 187

describe('no silent catch', () => {
  it('no new catch swallows an error without a word', () => {
    const found = offenders()
    expect(found.length, `${RULE}\n${found.join('\n')}`).toBeLessThanOrEqual(LEFT)
  })

  // TODO(robust/nets, 2026-12-06): turn on once the hardening branches have merged and LEFT reaches 0.
  it.skip('none at all', () => {
    const found = offenders()
    expect(found, RULE).toEqual([])
  })

  it('catches the empty ones', () => {
    expect(silentCatches('try { f() } catch {}\n')).toEqual([1])
    expect(silentCatches('try {\n  f()\n} catch (e) {\n}\n')).toEqual([3])
    expect(silentCatches('p.catch(() => {})\n')).toEqual([1])
    expect(silentCatches('p.catch(() => null)\n')).toEqual([1])
    expect(silentCatches('p.catch(() => undefined)\n')).toEqual([1])
    expect(silentCatches('p.catch(function () { return })\n')).toEqual([1])
    expect(silentCatches('for (;;) { try { f() } catch { continue } }\n')).toEqual([1])
    expect(silentCatches('function g() { try { return f() } catch { return false } }\n')).toEqual([1])
  })

  it('a quiet mark on the line or inside passes', () => {
    expect(silentCatches('try { f() } catch {} // quiet: optional\n')).toEqual([])
    expect(silentCatches('try { f() } catch {\n  // quiet: gone is fine\n}\n')).toEqual([])
    expect(silentCatches('p.catch(() => {}) // quiet: best effort\n')).toEqual([])
    expect(silentCatches('p.catch(() => { /* quiet: best effort */ })\n')).toEqual([])
    expect(silentCatches('// quiet: too far\n\ntry { f() } catch {}\n')).toEqual([3])
  })

  it('a catch that logs, shows or answers something passes', () => {
    expect(silentCatches('try { f() } catch (e) { console.error(e) }\n')).toEqual([])
    expect(silentCatches('p.catch((e) => setError(String(e)))\n')).toEqual([])
    expect(silentCatches('try { f() } catch { return fallback() }\n')).toEqual([])
    expect(silentCatches('p.catch(report)\n')).toEqual([])
    expect(silentCatches('const x = <div onClick={() => p.catch(() => {})} />\n', 'a.tsx')).toEqual([1])
  })

  it('reads the app source, tests left out', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
    expect(Object.keys(sources).some((p) => p.includes('.test.'))).toBe(false)
  })
})

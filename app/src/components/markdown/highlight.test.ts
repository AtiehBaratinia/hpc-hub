// A code block on the page is colored by the editor's own parsers and color rules (no second highlighter).
import { describe, expect, it } from 'vitest'

import { RULES } from '../code/colors'
import { langOf, tokens } from './highlight'

const cls = (color: string) => `md-tok${RULES.findIndex((r) => r.color === color)}`

describe('code colors on the page', () => {
  it('knows the names people write after ```', () => {
    expect(langOf('python')).toBe('python')
    expect(langOf('py title="fit.py"')).toBe('python')
    expect(langOf('bash')).toBe('shell')
    expect(langOf('c++')).toBe('cpp')
    expect(langOf('yaml')).toBe('yaml')
    expect(langOf('json')).toBe('json')
    expect(langOf('')).toBeNull()
    expect(langOf('text')).toBeNull()
  })
  it('colors Python and shell as the editor does', async () => {
    const code = 'def weighted_mean(y, w):\n    return 1  # done'
    const py = (await tokens(code, 'python'))!
    const at = (word: string) => py.find((t) => code.slice(t.from, t.to) === word)?.cls
    expect(at('def')).toBe(cls('var(--code-keyword)'))
    expect(at('weighted_mean')).toBe(cls('var(--code-function)'))
    expect(at('1')).toBe(cls('var(--code-number)'))
    expect(at('# done')).toBe(cls('var(--code-comment)'))
    const sh = 'module load python  # about 45 min'
    expect((await tokens(sh, 'bash'))!.some((t) => sh.slice(t.from, t.to) === '# about 45 min')).toBe(true)
  })
  it('an unknown language shows plain', async () => {
    expect(await tokens('anything', 'brainfork')).toBeNull()
  })
})

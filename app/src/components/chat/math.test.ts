// 2026-11-30 report: ChatGPT's math showed as typed, "\(3/4\)" and "\(4/3\)" in a table. LaTeX in a reply is drawn.
import { describe, expect, it } from 'vitest'

import { mathHtml } from './Math'
import { blocks, inline } from './model'

const kinds = (t: string) => inline(t).map((p) => [p.kind, p.text])

describe('math inside a line', () => {
  it('\\( … \\) is math, as Codex writes it', () => {
    expect(kinds('picks the first with probability \\(3/4\\) and the second')).toEqual([
      ['plain', 'picks the first with probability '], ['math', '3/4'], ['plain', ' and the second']])
    expect(kinds('\\(\\frac{1}{p(x)}\\)')).toEqual([['math', '\\frac{1}{p(x)}']])
  })
  it('$ … $ is math, as Claude writes it', () => {
    expect(kinds('the estimate $\\hat{N} = 1/p$ is unbiased')).toEqual([
      ['plain', 'the estimate '], ['math', '\\hat{N} = 1/p'], ['plain', ' is unbiased']])
    expect(kinds('$x$.')).toEqual([['math', 'x'], ['plain', '.']])
  })
  it('money, shell variables and an escaped $ stay as written', () => {
    for (const t of ['It costs $5 and $10 a month', 'between $5.50, or $6', 'echo $HOME/$USER', 'cd $SCRATCH and $HOME',
      'a literal \\$x\\$ here', 'price: $20$30']) {
      expect(inline(t).every((p) => p.kind === 'plain')).toBe(true)
    }
  })
  it('math in a table cell and inside bold is math too', () => {
    const t = blocks('| Path | Chance |\n|---|---|\n| First | \\(3/4\\) |')[0].table!
    expect(inline(t.rows[0][1])).toEqual([{ kind: 'math', text: '3/4' }])
    expect(inline('**one over \\(p\\)**')).toEqual([{ kind: 'bold', text: 'one over ' }, { kind: 'math', text: 'p', bold: true }])
  })
  it('code is never math', () => {
    expect(kinds('run `echo $A $B` then \\(x\\)')).toEqual([['plain', 'run '], ['code', 'echo $A $B'], ['plain', ' then '], ['math', 'x']])
    expect(blocks('```\n\\[ not math \\]\n```')).toEqual([{ code: true, text: '\\[ not math \\]' }])
  })
})

describe('math on lines of its own', () => {
  it('\\[ … \\] and $$ … $$ are display blocks, also over several lines', () => {
    expect(blocks('So\n\\[\n\\mathbb{E}[X] = \\sum_p 1\n\\]\nfor every path.')).toEqual([
      { code: false, text: 'So' }, { code: false, text: '\\mathbb{E}[X] = \\sum_p 1', math: true },
      { code: false, text: 'for every path.' }])
    expect(blocks('$$a^2 + b^2$$')).toEqual([{ code: false, text: 'a^2 + b^2', math: true }])
  })
})

describe('drawing it', () => {
  it('KaTeX draws it, and bad TeX shows as typed instead of breaking the chat', () => {
    expect(mathHtml('3/4', false)).toContain('class="katex"')
    expect(mathHtml('\\frac{1}{', false)).toContain('\\frac{1}{')
  })
  it('never takes HTML or links from the reply', () => {
    expect(mathHtml('\\href{javascript:alert(1)}{x}', false)).not.toContain('href="javascript')
    expect(mathHtml('<img src=x onerror=alert(1)>', false)).not.toContain('<img')
  })
})

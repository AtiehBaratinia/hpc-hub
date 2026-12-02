// The Markdown page (README files on the Code and Files pages): what links and pictures may do, how math is read,
// and how the Code page remembers Edit, Split or Preview.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MarkdownView } from './MarkdownView'
import { filePath, imageSource, linkTarget, safeUrl, slug } from './safe'
import { texDelims } from './tex'
import { isMarkdown, isPreviewKey, lastMdMode, rememberMdMode, toggledMode } from './viewMode'

vi.mock('../../rpc', () => ({ call: vi.fn(() => new Promise(() => {})) }))  // the backend needs a window
vi.mock('../app/platform', () => ({ inTauri: false, isMac: false }))

const SRC = { cluster: 'wulver', dir: '/home/jdoe/survey' }
const page = (text: string, extra: object = {}) =>
  renderToStaticMarkup(createElement(MarkdownView, { text, source: SRC, ...extra }))

describe('links: only web pages, mail and files next to this one', () => {
  it('keeps http, https, mailto and relative links as written', () => {
    for (const u of ['https://slurm.schedmd.com/sbatch.html', 'http://example.edu', 'mailto:jdoe@example.edu',
      'figures/a.png', './b.md', '../c.md', '/home/jdoe/d.md', '#method', '~/notes.md']) expect(safeUrl(u)).toBe(u)
  })
  it('drops every other kind, also when hidden with case, spaces or tabs', () => {
    for (const u of ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)',
      'java\nscript:alert(1)', 'file:///etc/passwd', 'data:text/html,<b>x</b>', 'vbscript:x', 'ftp://host.example/a',
      '//evil.example/x', 'tauri://localhost', 'blob:https://x']) expect(safeUrl(u)).toBe('')
  })
  it('says what a link does', () => {
    expect(linkTarget('https://example.edu/a')).toEqual({ kind: 'web', url: 'https://example.edu/a' })
    expect(linkTarget('mailto:jdoe@example.edu')).toEqual({ kind: 'mail', url: 'mailto:jdoe@example.edu' })
    expect(linkTarget('#run-it')).toEqual({ kind: 'anchor', id: 'run-it' })
    expect(linkTarget('fit.py#L12', SRC.dir)).toEqual({ kind: 'file', path: '/home/jdoe/survey/fit.py', line: 12 })
    expect(linkTarget('javascript:alert(1)', SRC.dir)).toBeNull()
    expect(linkTarget('notes.md')).toBeNull()  // relative, with no folder to read it from
  })
  it('the page draws a dropped link as words that do nothing', () => {
    const html = page('[a](javascript:alert(1)) [b](file:///etc/passwd) [c](data:text/html,x) [d](https://example.edu)')
    expect(html).not.toMatch(/href="(javascript|file|data):/i)
    expect(html.match(/class="md-dead"/g)).toHaveLength(3)
    expect(html).toContain('href="https://example.edu" data-url="https://example.edu"')
  })
  it('HTML typed in the file shows as text and never runs', () => {
    const html = page('<script>alert(1)</script>\n\nHi <img src=x onerror=alert(1)> <!-- a note -->')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).not.toContain('a note')
  })
})

describe('pictures', () => {
  it('a relative picture is joined to the file\'s folder, with ./ and .. worked out', () => {
    expect(imageSource('figures/ci_width.png', SRC.dir)).toEqual({ kind: 'file', path: '/home/jdoe/survey/figures/ci_width.png' })
    expect(imageSource('./figures/../plots/a%20b.png', SRC.dir)).toEqual({ kind: 'file', path: '/home/jdoe/survey/plots/a b.png' })
    expect(imageSource('../shared/logo.svg?raw=1#top', SRC.dir)).toEqual({ kind: 'file', path: '/home/jdoe/shared/logo.svg' })
    expect(imageSource('/project/ab12/fig.png', SRC.dir)).toEqual({ kind: 'file', path: '/project/ab12/fig.png' })
  })
  it('a web picture is never fetched, data: and the rest are not shown', () => {
    expect(imageSource('https://example.edu/a.png', SRC.dir)).toEqual({ kind: 'web', url: 'https://example.edu/a.png' })
    expect(imageSource('data:image/svg+xml;base64,PHN2Zz4=', SRC.dir)).toBeNull()
    expect(imageSource('file:///etc/a.png', SRC.dir)).toBeNull()
    expect(filePath('a.png')).toBeNull()
  })
  it('the page reads a picture next to the file from the cluster, and shows a web one as a link', () => {
    const html = page('![Interval width](figures/ci_width.png)\n\n![logo](https://example.edu/logo.png)')
    expect(html).toContain('title="/home/jdoe/survey/figures/ci_width.png"')  // waiting for files.read
    expect(html).not.toContain('src="https://example.edu/logo.png"')
    expect(html).toContain('data-url="https://example.edu/logo.png"')
  })
})

describe('the page', () => {
  it('draws tables, task boxes (that only show), math and code', () => {
    const html = page('| Seed | Runs |\n|-----:|:-----|\n| 1 | 500 |\n\n- [x] Clean\n- [ ] Write up\n\n$$\n\\bar{y}_w\n$$\n\n```python\nimport numpy\n```')
    expect(html).toContain('<th style="text-align:right">Seed</th>')
    expect(html).toContain('role="checkbox" aria-checked="true" aria-disabled="true"')
    expect(html).toContain('role="checkbox" aria-checked="false" aria-disabled="true"')
    expect(html).not.toContain('<input')
    expect(html).toContain('class="katex-display"')
    expect(html).toContain('<code class="language-python">import numpy')
  })
  it('in Split, each block says its source lines (the scroll in step and the cursor\'s block use them)', () => {
    const html = page('# Title\n\nText\n\n- a\n- b\n\n$$\nx\n$$', { lines: true })
    expect(html).toContain('<h1 data-line="1" data-end="1" id="title">')
    expect(html).toContain('<p data-line="3" data-end="3">')
    expect(html).toContain('<li data-line="6" data-end="6">')
    expect(html).toContain('<div class="md-math" data-line="8" data-end="10">')
  })
  it('headings have ids for #links in the page', () => {
    expect(slug('Run it')).toBe('run-it')
    expect(slug('Seeds 4 & 5: next')).toBe('seeds-4--5-next')
  })
})

describe('math as people and agents write it', () => {
  it('keeps every line where it was', () => {
    const text = 'a \\(x\\) b\n\\[\ny\n\\]\ncosts $5 and $10\n```\necho $HOME\n```\n    echo $PATH\n'
    expect(texDelims(text).split('\n')).toHaveLength(text.split('\n').length)
  })
  it('reads \\( \\) and \\[ \\] as math, escapes a $ that is not, and leaves code alone', () => {
    expect(texDelims('a \\(x\\) b')).toBe('a $x$ b')
    expect(texDelims('\\[\ny\n\\]')).toBe('$$\ny\n$$')
    expect(texDelims('costs $5 and $10, $x$ is math')).toBe('costs \\$5 and \\$10, $x$ is math')
    expect(texDelims('run `echo $A` then')).toBe('run `echo $A` then')
    expect(texDelims('```bash\necho $HOME\n```')).toBe('```bash\necho $HOME\n```')
    expect(texDelims('Run:\n\n    echo $PATH\n')).toBe('Run:\n\n    echo $PATH\n')
    expect(texDelims('- item\n\n    more $5 here')).toBe('- item\n\n    more \\$5 here')  // a list item's text, not code
  })
})

describe('Edit, Split or Preview on the Code page', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('Preview the first time, then the last one picked, kept for the next start', () => {
    const kept = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) } })
    expect(lastMdMode()).toBe('preview')
    rememberMdMode('split')
    expect(lastMdMode()).toBe('split')
    rememberMdMode('edit')
    expect(lastMdMode()).toBe('edit')
    kept.set('hpchub-md-view', 'nonsense')
    expect(lastMdMode()).toBe('preview')
  })
  it('without storage (a private window) it is Preview, and picking still works for the visit', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } })
    expect(lastMdMode()).toBe('preview')
    expect(() => rememberMdMode('split')).not.toThrow()
  })
  it('Ctrl+Shift+V goes to the page, and from it back to the text', () => {
    expect(toggledMode('edit')).toBe('preview')
    expect(toggledMode('split')).toBe('preview')
    expect(toggledMode('preview')).toBe('edit')
  })
  it('the key is Ctrl+Shift+V (Cmd on a Mac), never in a terminal or a box, where it pastes', () => {
    const el = (inside: string | null) => ({ closest: (sel: string) => inside && sel.includes(inside) ? {} : null })
    const key = (over: object) => ({ key: 'V', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false,
      target: el(null) as unknown as EventTarget, ...over })
    expect(isPreviewKey(key({}), false)).toBe(true)
    expect(isPreviewKey(key({ key: 'v' }), false)).toBe(true)
    expect(isPreviewKey(key({ shiftKey: false }), false)).toBe(false)  // Ctrl+V pastes
    expect(isPreviewKey(key({ altKey: true }), false)).toBe(false)
    expect(isPreviewKey(key({}), true)).toBe(false)
    expect(isPreviewKey(key({ ctrlKey: false, metaKey: true }), true)).toBe(true)
    expect(isPreviewKey(key({ target: el('.xterm') as unknown as EventTarget }), false)).toBe(false)
    expect(isPreviewKey(key({ target: el('textarea') as unknown as EventTarget }), false)).toBe(false)
  })
  it('knows a Markdown file by its name', () => {
    expect(['README.md', 'notes.MARKDOWN', 'report.Rmd', 'paper.qmd'].every(isMarkdown)).toBe(true)
    expect(['run.slurm', 'md', 'a.mdx', 'readme.txt'].some(isMarkdown)).toBe(false)
  })
})

// 2026-11-29 report: the Linux window kept going blank. WebKitGTK aborted in its `text-wrap: pretty` layout
// (InlineContentConstrainer::prettifyRange), which index.css turned on for the whole page.
import { describe, expect, it } from 'vitest'

import main from '../../main.tsx?raw'
import { installTextWrap, prettyWrapSafe } from './textWrap'

const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36'

// Vitest empties CSS imports (even ?raw), so the file is read from disk. By a name, not `import 'node:fs'`:
// node's types would change setTimeout's type for the whole app (tsc -b).
const NODE_FS = 'node:fs'
const fs: { readFileSync(path: URL, encoding: 'utf8'): string } = await import(/* @vite-ignore */ NODE_FS)
const css = fs.readFileSync(new URL('../../index.css', import.meta.url), 'utf8')
const sources = import.meta.glob(['../../**/*.{ts,tsx}', '!../../**/*.test.ts'],
  { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('text-wrap: pretty only where it does not crash the window', () => {
  it('WebKit (the Linux AppImage, macOS, Safari) does not get it', () => {
    for (const ua of [LINUX, MAC, SAFARI]) expect(prettyWrapSafe(ua)).toBe(false)
  })

  it('Chromium (WebView2 on Windows, Android) keeps it', () => {
    for (const ua of [WINDOWS, ANDROID]) expect(prettyWrapSafe(ua)).toBe(true)
  })

  it('the start marks the page only on a safe engine, and clears a stale mark', () => {
    const safe = { dataset: {} as DOMStringMap }
    installTextWrap(safe, WINDOWS)
    expect(safe.dataset.wrap).toBe('pretty')
    const linux = { dataset: { wrap: 'pretty' } as DOMStringMap }
    installTextWrap(linux, LINUX)
    expect(linux.dataset.wrap).toBeUndefined()
  })

  it('index.css turns it on only under the mark', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}')
    const pretty = rules.filter((r) => /text-wrap(-style)?\s*:\s*pretty/.test(r))
    expect(pretty.length).toBe(1)
    expect(pretty[0]).toMatch(/:root\[data-wrap="pretty"\]\s+body\s*\{/)
  })

  it('main.tsx marks the page before the first render', () => {
    expect(main).toContain('installTextWrap()')
    expect(main.indexOf('installTextWrap()')).toBeLessThan(main.indexOf('createRoot('))
  })

  it('no page or component turns it on by itself (Tailwind text-pretty, inline style)', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
    for (const [file, src] of Object.entries(sources)) {
      if (file.endsWith('textWrap.ts')) continue
      expect(src, file).not.toMatch(/\btext-pretty\b|textWrap(Style)?:\s*['"]pretty|text-wrap(-style)?:\s*pretty/)
    }
  })
})

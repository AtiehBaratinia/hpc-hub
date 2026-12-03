// Help showed as blank with half the page list missing after scrolling down Advanced (owner, 2026-12-03): Settings
// now goes back to the top itself before a page or a search replaces what is in its scrolling area.
import { describe, expect, it } from 'vitest'

import src from './Preferences.tsx?raw'
import { toTop } from './settingsPages'

describe('Settings goes back to the top', () => {
  it('scrolls the area the pages sit in', () => {
    const area = { scrollTop: 640 }
    toTop({ parentElement: area })
    expect(area.scrollTop).toBe(0)
  })

  it('does nothing before the dialog is drawn', () => {
    expect(() => toTop(null)).not.toThrow()
    expect(() => toTop({ parentElement: null })).not.toThrow()
  })

  it('before changing page, and when a search starts or ends', () => {
    expect(src).toMatch(/const go = \(p: PageId\) => \{ toTop\(grid\.current\); setQuery/)
    expect(src).toMatch(/const find = [^\n]*toTop\(grid\.current\)/)
    expect(src).toContain('<SearchField value={query} onChange={find}')
    expect(src).toContain('<div ref={grid} className="grid')
  })
})

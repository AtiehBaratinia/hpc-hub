// 2026-12-01: right-clicking a file path in the chat offered the web view's "Copy Link Location", which copied the
// page's own address
import { describe, expect, it, vi } from 'vitest'

import { chatMenu } from './chatMenu'
import page from '../markdown/MarkdownView.tsx?raw'
import view from './ChatView.tsx?raw'

const acts = () => ({ copy: vi.fn(), open: vi.fn(), link: vi.fn() })
const labels = (m: ReturnType<typeof chatMenu>) => m.map((s) => s.map((i) => i.label))

describe("the chat's right-click menu", () => {
  it('on a file path: copy the path or open it in Code', () => {
    const a = acts()
    const m = chatMenu({ path: '~/survey/draft/proposal.pdf' }, '', '', a)
    expect(labels(m)).toEqual([['Copy path', 'Open in Code']])
    m[0][0].onClick()
    expect(a.copy).toHaveBeenCalledWith('~/survey/draft/proposal.pdf')  // the path, never the page's address
  })
  it('on a link: copy it or open it', () => {
    const a = acts()
    const m = chatMenu(null, 'https://example.edu/page', '', a)
    expect(labels(m)).toEqual([['Copy link', 'Open link']])
    m[0][0].onClick()
    expect(a.copy).toHaveBeenCalledWith('https://example.edu/page')
  })
  it('another Chrome profile only with the Chrome profile switch on (off by default, 2026-12-02)', () => {
    expect(labels(chatMenu(null, 'https://example.edu/page', '', acts()))[0]).not.toContain('Open in another Chrome profile')
    const inProfile = vi.fn()
    const m = chatMenu(null, 'https://example.edu/page', '', { ...acts(), inProfile })
    expect(labels(m)).toEqual([['Copy link', 'Open link', 'Open in another Chrome profile']])
    m[0][2].onClick()
    expect(inProfile).toHaveBeenCalledWith('https://example.edu/page')
    expect(view).toContain('inProfile: chromeProfilesListed() ? (u) => void pickProfile(u) : undefined')
  })
  it('with text selected: Copy first', () => {
    expect(labels(chatMenu({ path: '/x' }, '', 'some words', acts()))[0]).toEqual(['Copy'])
    expect(chatMenu(null, '', '   ', acts())).toEqual([])  // nothing to offer: nothing shows
  })
  it('the paths and links carry what the menu needs, and the view uses it', () => {
    expect(page).toContain('data-spot={spot}')
    expect(page).toContain('data-url={to.url}')
    expect(view).toContain('chatMenu(')
  })
})

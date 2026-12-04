// A terminal tab's links open in the browser through openLink, the whole address, both kinds: ones the program marked
// itself (OSC 8) and ones found in the text. 2026-12-03, Linux beta tester (0.2.9-beta.81, Ubuntu): Claude Code's
// login link in a Terminal tab did nothing when clicked.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Link = { text: string; range: { start: { x: number; y: number }; end: { x: number; y: number } }; activate: () => void }
type Provider = { provideLinks: (line: number, done: (links: Link[] | undefined) => void) => void }
const h = vi.hoisted(() => ({
  options: {} as { linkHandler?: { activate: (e: unknown, url: string) => void } },
  providers: [] as Provider[], rows: [] as string[], cols: 40, notes: [] as string[], copies: true, profiles: false,
}))

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    constructor(o: typeof h.options) { h.options = o }
    get cols() { return h.cols }
    buffer = { active: { getLine: (i: number) => i < h.rows.length
      ? { translateToString: () => h.rows[i].padEnd(h.cols, ' ') } : undefined } }
    loadAddon() {}
    registerLinkProvider(p: Provider) { h.providers.push(p) }
  },
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class {} }))
vi.mock('../app/openLink', () => ({ openLink: vi.fn(async () => {}), chromeProfilesListed: () => h.profiles }))
vi.mock('./xterm', () => ({ theme: () => ({}), clipboardKeys: () => {}, copyText: vi.fn(async () => h.copies) }))
vi.mock('./tabNotify', () => ({ tabNotify: (text: string) => { h.notes.push(text) } }))
vi.stubGlobal('document', { createElement: () => ({}) })

import { openLink } from '../app/openLink'
import { clickLink, makeTab } from './makeTab'
import { copyText } from './xterm'

const LOGIN = 'https://claude.com/cai/oauth/authorize?code=true&client_id=00000000-0000-0000-0000-000000000000' +
  '&response_type=code&redirect_uri=https%3A%2F%2Fplatform.example.com%2Fcallback&scope=user%3Ainference' +
  '&state=AbCdEfGh123'
const fields = { cluster: 'wulver', session: 'tmux-1', kind: 'tmux', node: 'n0042', title: 'Claude', color: '' } as const

beforeEach(() => {
  h.providers = []; h.rows = []; h.notes = []; h.copies = true; h.profiles = false
  vi.mocked(openLink).mockReset().mockResolvedValue(undefined); vi.mocked(copyText).mockClear()
})

describe('terminal links open in the browser', () => {
  it('a link the program marked (OSC 8) opens through openLink, not xterm\'s confirm and window.open', () => {
    makeTab('t1', fields)
    expect(h.options.linkHandler).toBeDefined()
    h.options.linkHandler!.activate({}, LOGIN)
    expect(openLink).toHaveBeenCalledWith(LOGIN)
  })

  it('a click on any row of the login link in a padded box opens the whole link', () => {
    makeTab('t1', fields)
    const cut = LOGIN.match(new RegExp(`.{1,${h.cols - 2}}`, 'g'))!.map((r) => ' ' + r)
    h.rows = [' Browser didn\'t open? Use the url below to sign in (c to copy)', '', ...cut, '', ' Paste code here >']
    expect(h.providers).toHaveLength(1)
    for (let row = 2; row < 2 + cut.length; row++) {
      let links: Link[] | undefined
      h.providers[0].provideLinks(row + 1, (l) => { links = l })  // xterm's rows here are 1-based
      expect(links).toHaveLength(1)
      expect(links![0].text).toBe(LOGIN)
      expect(links![0].range.start).toEqual({ x: 2, y: 3 })
      expect(links![0].range.end.y).toBe(2 + cut.length)
      links![0].activate()
      expect(openLink).toHaveBeenLastCalledWith(LOGIN)
    }
  })
})

// 2026-12-04 owner (Ubuntu, after the fix above): "still the link when I click nothing happend": the click worked, the
// browser didn't show. A click now always says what happened, and the link is on the clipboard either way.
describe('a clicked link is never silent', () => {
  it('opens, copies, and says so', async () => {
    await clickLink(LOGIN)
    expect(openLink).toHaveBeenCalledWith(LOGIN)
    expect(copyText).toHaveBeenCalledWith(LOGIN)
    expect(h.notes).toEqual(['Opened in your browser. The link is copied too, in case your browser didn\'t come up.'])
  })
  it('when the browser could not be started: the link is copied to paste', async () => {
    vi.mocked(openLink).mockRejectedValue(new Error('no browser'))
    await clickLink(LOGIN)
    expect(h.notes).toEqual(['Couldn\'t open your browser. The link is copied: paste it into your browser.'])
  })
  it('nothing copied and not opened: the reason shows', async () => {
    h.copies = false
    vi.mocked(openLink).mockRejectedValue(new Error('no browser'))
    await clickLink(LOGIN)
    expect(h.notes[0]).toContain('no browser')
  })
  it('the Chrome profile picker shows instead of a note', async () => {
    h.profiles = true
    await clickLink(LOGIN)
    expect(h.notes).toEqual([])
  })
})

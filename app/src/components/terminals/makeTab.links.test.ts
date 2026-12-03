// A terminal tab's links open in the browser through openLink, the whole address, both kinds: ones the program marked
// itself (OSC 8) and ones found in the text. 2026-12-03, Linux beta tester (0.2.9-beta.81, Ubuntu): Claude Code's
// login link in a Terminal tab did nothing when clicked.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Link = { text: string; range: { start: { x: number; y: number }; end: { x: number; y: number } }; activate: () => void }
type Provider = { provideLinks: (line: number, done: (links: Link[] | undefined) => void) => void }
const h = vi.hoisted(() => ({
  options: {} as { linkHandler?: { activate: (e: unknown, url: string) => void } },
  providers: [] as Provider[], rows: [] as string[], cols: 40,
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
vi.mock('../app/openLink', () => ({ openLink: vi.fn(async () => {}) }))
vi.mock('./xterm', () => ({ theme: () => ({}), clipboardKeys: () => {} }))
vi.mock('./tabNotify', () => ({ tabNotify: () => {} }))
vi.stubGlobal('document', { createElement: () => ({}) })

import { openLink } from '../app/openLink'
import { makeTab } from './makeTab'

const LOGIN = 'https://claude.com/cai/oauth/authorize?code=true&client_id=00000000-0000-0000-0000-000000000000' +
  '&response_type=code&redirect_uri=https%3A%2F%2Fplatform.example.com%2Fcallback&scope=user%3Ainference' +
  '&state=AbCdEfGh123'
const fields = { cluster: 'wulver', session: 'tmux-1', kind: 'tmux', node: 'n0042', title: 'Claude', color: '' } as const

beforeEach(() => { h.providers = []; h.rows = []; vi.mocked(openLink).mockClear() })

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

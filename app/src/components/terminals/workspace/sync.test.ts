// The tabs open here go to the cluster's workspace.json as they change, so every computer opens the same ones;
// closing a tab takes it off; a tab another computer keeps is never taken off from here.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../rpc', () => ({ call: vi.fn(), on: () => () => {} }))
vi.mock('../tabStore', () => ({ getState: () => ({ tabs: [], current: null }), subscribe: () => () => {} }))

const { plan } = await import('./sync')
const { withKept } = await import('../sessionText')

const tab = (session: string, title = session, cluster = 'wulver') =>
  ({ cluster, session, kind: 'tmux' as const, title, color: '', node: 'n0042' })
const sign = (title: string) => `${title}\u0000\u0000n0042`

describe('what is said to the cluster', () => {
  it('nothing for a cluster whose kept tabs weren\'t read yet', () => {
    expect(plan([tab('a')], new Map(), new Set())).toEqual({})
  })
  it('a tab opened here, and one renamed', () => {
    const before = new Map([['wulver', new Map([['a', sign('a')]])]])
    expect(plan([tab('a', 'survey'), tab('b')], before, new Set(['wulver']))).toEqual({ wulver: {
      add: [{ session: 'a', kind: 'tmux', title: 'survey', color: '', node: 'n0042' },
        { session: 'b', kind: 'tmux', title: 'b', color: '', node: 'n0042' }], remove: [] } })
  })
  it('a tab closed here goes off every computer; one this computer never had is left alone', () => {
    const before = new Map([['wulver', new Map([['a', sign('a')]])]])
    expect(plan([], before, new Set(['wulver']))).toEqual({ wulver: { add: [], remove: ['a'] } })
  })
  it('a session that came back takes its old tab\'s place', () => {
    const before = new Map([['wulver', new Map([['old', sign('old')]])]])
    const swaps = new Map([['wulver/new', 'old']])
    expect(plan([tab('new')], before, new Set(['wulver']), swaps).wulver).toEqual({
      add: [{ session: 'new', kind: 'tmux', title: 'new', color: '', node: 'n0042', replaces: 'old' }],
      remove: ['old'] })
  })
  it('logs and other clusters\' tabs are not this cluster\'s', () => {
    expect(plan([tab('', 'log'), tab('x', 'x', 'yale')], new Map(), new Set(['wulver']))).toEqual({})
  })
})

describe('the Sessions list', () => {
  it('shows the kept tabs that died or ended, after the running ones, once each', () => {
    const listed = [{ name: 'hpchub-term-1', kind: 'tmux' as const, created: 0, attached: 0, label: '', color: '',
      command: 'bash', windows: 1, path: '', remote: '', node: 'n0057', title: 'run', agent: 'term', job: '' }]
    const k = (session: string, state: 'live' | 'gone' | 'ended') => ({ session, kind: 'tmux' as const, title: session,
      color: '', node: 'n0042', job: '812345', folder: '/home/jdoe', state, ended: 1 })
    const items = withKept(listed, [k('hpchub-term-1', 'gone'), k('hpchub-claude-812345-3f2a9c1e', 'gone'),
      k('hpchub-term-2', 'ended'), k('hpchub-term-3', 'live')])
    expect(items.map((s) => [s.name, s.agent])).toEqual([['hpchub-term-1', 'term'],
      ['hpchub-claude-812345-3f2a9c1e', 'claude'], ['hpchub-term-2', 'term']])
  })
})

// Live or not, at a glance (the owner's mockup sessions-continue.html): the same mark on a tab, its Sessions row and
// the bar under it.
import { describe, expect, it } from 'vitest'

import { rowMark, runMark, tabMark } from './marks'
import type { Run } from './store'
import type { KeptTab } from './types'

const kept = (state: KeptTab['state']): KeptTab => ({ session: 'hpchub-term-1202-101500', kind: 'tmux',
  title: 'bootstrap', color: '', node: 'n0042', job: '812345', folder: '/home/jdoe/survey', state, ended: 0 })
const running = { pty: 3, ended: false }
const over = { pty: null, ended: true }
const run = (phase: Run['phase'], done: string[] = []): Run => ({ cluster: 'wulver', phase, node: '', job: '',
  picks: [{ session: 'hpchub-term-1202-101500', message: '' }], from: '812345', since: 0, doing: '', done, failed: [] })

describe('a tab\'s mark', () => {
  it('is live while its session runs, whatever the file said last', () => {
    expect(tabMark(running, kept('gone'))).toBe('live')
  })
  it('is Node gone or Ended once its connection ended and the cluster says why', () => {
    expect(tabMark(over, kept('gone'))).toBe('gone')
    expect(tabMark(over, kept('ended'))).toBe('ended')
  })
  it('says nothing while it isn\'t known yet (its banner does)', () => {
    expect(tabMark(over, kept('live'))).toBe('')
    expect(tabMark(over)).toBe('')
  })
  it('is Attaching while it opens', () => {
    expect(tabMark({ pty: null, ended: false })).toBe('attaching')
  })
  it('waits for the node, then starts, while it comes back', () => {
    expect(tabMark(over, kept('gone'), runMark(run('wait'), 'hpchub-term-1202-101500'))).toBe('waiting')
    expect(tabMark(over, kept('gone'), runMark(run('node'), 'hpchub-term-1202-101500'))).toBe('starting')
    expect(runMark(run('node', ['hpchub-term-1202-101500']), 'hpchub-term-1202-101500')).toBe('')
    expect(runMark(run('done'), 'hpchub-term-1202-101500')).toBe('')
    expect(runMark(run('wait'), 'hpchub-term-1202-999999')).toBe('')
  })
})

describe('a Sessions row\'s mark', () => {
  it('is its open tab\'s', () => {
    expect(rowMark(false, over, kept('gone'))).toBe('gone')
  })
  it('is live when tmux lists it and no tab is open', () => {
    expect(rowMark(true)).toBe('live')
  })
  it('is what the cluster kept for a tab not open here', () => {
    expect(rowMark(false, undefined, kept('gone'))).toBe('gone')
    expect(rowMark(false, undefined, kept('ended'))).toBe('ended')
    expect(rowMark(false, undefined, kept('live'))).toBe('')
  })
})

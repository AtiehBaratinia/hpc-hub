import { describe, expect, it } from 'vitest'

import { nodeLeft } from './nodeLeft'

// 2026-12-08: the owner wanted the chat to show how much time its node has left (design A)
const on = { node: 'n0042', job: '123', connected: true }

describe('time left in the chat bar', () => {
  it('says the minutes left on the chat\'s node', () => {
    expect(nodeLeft('n0042', on, 24 * 60)?.text).toBe('24 min left')
    expect(nodeLeft('n0042', on, 83 * 60)?.text).toBe('1 h 23 min left')
  })
  it('turns yellow under 10 minutes and red under 3', () => {
    expect(nodeLeft('n0042', on, 24 * 60)?.tone).toBe('')
    expect(nodeLeft('n0042', on, 7 * 60)?.tone).toBe('warn')
    expect(nodeLeft('n0042', on, 2 * 60)?.tone).toBe('bad')
  })
  it('hover says when it ends and which job', () => {
    const tip = nodeLeft('n0042', on, 600, new Date(2026, 11, 8, 1, 35))?.tip ?? ''
    expect(tip).toMatch(/^n0042 ends at 1:45/)
    expect(tip).toContain('job 123')
  })
  it('nothing when unknown, or the chat is on another node, or not connected', () => {
    expect(nodeLeft('n0042', on, null)).toBeNull()
    expect(nodeLeft('n0007', on, 600)).toBeNull()  // an older node: its time isn't this one
    expect(nodeLeft('n0042', { ...on, connected: false }, 600)).toBeNull()
    expect(nodeLeft(undefined, on, 600)).toBeNull()
    expect(nodeLeft('n0042', undefined, 600)).toBeNull()
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sayElsewhereOnce } from './elsewhere'

// 2026-12-08: the notice about tabs from the other computer came back at every connect
describe('the notice about tabs from another computer', () => {
  let kept: Map<string, string>
  beforeEach(() => {
    kept = new Map()
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => { kept.set(k, v) } })
  })
  it('shows the first time', () => {
    expect(sayElsewhereOnce()).toBe(true)
  })
  it('never again after that', () => {
    sayElsewhereOnce()
    expect(sayElsewhereOnce()).toBe(false)
    expect(sayElsewhereOnce()).toBe(false)
  })
  it('stays said after a restart (kept in storage)', () => {
    sayElsewhereOnce()
    expect(kept.get('hpc-hub.tabs-elsewhere-said')).toBe('1')
  })
  it('without storage it still shows (nothing breaks)', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } })
    expect(sayElsewhereOnce()).toBe(true)
  })
})

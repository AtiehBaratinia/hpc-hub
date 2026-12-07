import { afterEach, describe, expect, it, vi } from 'vitest'

// The backend could not be reached at all (its pipe broke, it stopped): the call failed for its caller, but a caller
// that lets it go (.catch(() => {})) left no trace, and its waiting answer was kept forever (2026-12-06).
const tauri = vi.hoisted(() => ({ broken: true, deliver: (_line: string) => {} }))
vi.mock('@tauri-apps/api/event', () => ({
  listen: async (name: string, fn: (e: { payload: string }) => void) => {
    if (name === 'rpc') tauri.deliver = (line) => fn({ payload: line })
    return () => {}
  },
}))
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (_name: string, { line }: { line: string }) => {
    if (tauri.broken) throw new Error('the backend is not running')
    const { id } = JSON.parse(line) as { id: number }
    tauri.deliver(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Connect to Wulver first' } }))
  },
}))
vi.mock('./components/app/platform', () => ({ inTauri: true }))

import { caughtLines, failureFor, forgetAll, noted } from './components/report/recent'
import { call } from './rpc'

afterEach(() => { forgetAll(); tauri.broken = true })

describe('a call that could not be sent', () => {
  it('is kept for a report with the reason, and still fails for its caller', async () => {
    await expect(call('files.places', { cluster: 'wulver' })).rejects.toThrow('the backend is not running')
    expect(failureFor('the backend is not running')?.method).toBe('files.places')
  })
  it('a caller that lets it go adds no second line for the same failure', async () => {
    await call('files.places', { cluster: 'wulver' }).catch(noted('Could not list the places'))
    expect(caughtLines()).toEqual([])
  })
})

describe('noted', () => {
  it('a refused call is kept once, by rpc.ts', async () => {
    tauri.broken = false
    expect(await call('files.places').catch(noted('Could not list the places', 'none'))).toBe('none')
    expect(failureFor('Connect to Wulver first')?.method).toBe('files.places')
    expect(caughtLines()).toEqual([])
  })
  it('keeps any other failure with what failed and why', () => {
    noted('Could not close the sign-in window')(new Error('no such window'))
    expect(caughtLines().at(-1)).toMatch(/\d\d:\d\d:\d\d {2}Could not close the sign-in window: no such window$/)
  })
  it('a bug in the code that used the answer is kept too', async () => {
    tauri.broken = false
    await call('files.places').then(() => {}, () => { throw new TypeError('x is undefined') })
      .catch(noted('Could not list the places'))
    expect(caughtLines().at(-1)).toContain('Could not list the places: x is undefined')
  })
  it('counts the same failure again on its line instead of filling the log', () => {
    for (let i = 0; i < 40; i++) noted('A quiet update check failed')(new Error('offline'))
    noted('Could not copy')(new Error('denied'))
    expect(caughtLines()).toHaveLength(2)
    expect(caughtLines()[0]).toContain('A quiet update check failed: offline (40 times)')
  })
})

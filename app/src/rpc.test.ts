import { describe, expect, it, vi } from 'vitest'

// The backend's answer can come before the send itself is done: a call it refuses at once ("Connect to Wulver
// (NJIT) first") failed while nothing waited on it yet, so the page counted it as an error nobody caught and offered
// a bug report, though the screen that called it handled the failure (2026-12-05, a Windows tester's report).
const tauri = vi.hoisted(() => ({ deliver: (_line: string) => {} }))
vi.mock('@tauri-apps/api/event', () => ({
  listen: async (name: string, fn: (e: { payload: string }) => void) => {
    if (name === 'rpc') tauri.deliver = (line) => fn({ payload: line })
    return () => {}
  },
}))
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (_name: string, { line }: { line: string }) => {
    const { id } = JSON.parse(line) as { id: number }
    tauri.deliver(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Connect to Wulver (NJIT) first' } }))
    await new Promise((r) => setTimeout(r, 20))  // the send's own answer comes after the backend's
  },
}))
vi.mock('./components/app/platform', () => ({ inTauri: true }))

import { call } from './rpc'

type Hook = (e: unknown) => void
// the tests run in Node, where a promise nobody waited on is an 'unhandledRejection' (the app has no Node types)
const node = (globalThis as unknown as { process: { on(e: string, f: Hook): void; off(e: string, f: Hook): void } }).process

describe('a call the backend refuses at once', () => {
  it('fails for its caller only, never as an error nobody caught', async () => {
    const uncaught: unknown[] = []
    const note = (e: unknown) => { uncaught.push(e) }
    node.on('unhandledRejection', note)
    try {
      await expect(call('workspace.read', { cluster: 'wulver' })).rejects.toThrow('Connect to Wulver (NJIT) first')
      await new Promise((r) => setTimeout(r, 50))
      expect(uncaught).toEqual([])
    } finally {
      node.off('unhandledRejection', note)
    }
  })
})

// The backend stopped by itself: before, the window waited forever. Now waiting calls fail at once, and a banner says
// so with Restart and where the log is; a stop on purpose (quit, an update, Restart itself) shows no banner.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const tauri = vi.hoisted(() => ({
  asked: [] as string[],
  deliver: (_line: string) => {},
  close: (_payload: unknown) => {},
  answer: true,  // the backend answers each call
  restart: async (): Promise<unknown> => undefined,
  stopped: async (): Promise<unknown> => null,
}))
vi.mock('@tauri-apps/api/event', () => ({
  listen: async (name: string, fn: (e: { payload: unknown }) => void) => {
    if (name === 'rpc') tauri.deliver = (line) => fn({ payload: line })
    if (name === 'rpc-closed') tauri.close = (payload) => fn({ payload })
    return () => {}
  },
}))
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (name: string, args?: { line: string }) => {
    tauri.asked.push(name)
    if (name === 'backend_restart') return tauri.restart()
    if (name === 'backend_stopped') return tauri.stopped()
    if (name === 'rpc_send' && tauri.answer) {
      const { id } = JSON.parse(args!.line) as { id: number }
      setTimeout(() => tauri.deliver(JSON.stringify({ jsonrpc: '2.0', id, result: 'n0042' })), 0)
    }
  },
}))
vi.mock('./platform', () => ({ inTauri: true }))

import { en } from '../../i18n'
import { failureFor, forgetAll } from '../report/recent'
import { call, notify } from '../../rpc'
import { BackendStopped } from './BackendStopped'
import banner from './BackendStopped.tsx?raw'
import main from '../../main.tsx?raw'
import { backendEnded, backendStopped, checkBackend, forgetStopped, onBackendStopped, restartBackend } from './backendGone'

const B = en.app.backendStopped
const LOG = '/home/jdoe/.cache/hpc-hub'
const html = () => renderToStaticMarkup(<BackendStopped />).replaceAll('&#x27;', "'")

afterEach(() => { forgetStopped(); forgetAll(); tauri.asked = []; tauri.answer = true })

describe('the banner', () => {
  it('shows when the backend crashed, with Restart and where the log is', () => {
    const seen: unknown[] = []
    onBackendStopped((e) => seen.push(e))
    backendEnded({ crashed: true, log: LOG })
    expect(backendStopped()).toEqual({ crashed: true, log: LOG })
    expect(seen).toEqual([null, { crashed: true, log: LOG }])
    const page = html()
    expect(page).toContain('role="alert"')
    expect(page).toContain(B.title)
    expect(page).toContain(B.restart)
    expect(page).toContain(`Its log is in ${LOG} (hpc-hub.log and window.log).`)
  })

  it('never shows for a stop on purpose (quit, an update, a restart)', () => {
    backendEnded({ crashed: false, log: LOG })
    expect(backendStopped()).toBeNull()
    expect(html()).toBe('')
  })

  it('never shows for an older window shell, which says nothing about why', () => {
    backendEnded(null)
    backendEnded(undefined)
    expect(backendStopped()).toBeNull()
  })

  it('leaves the log line out when the folder is not known', () => {
    backendEnded({ crashed: true, log: null })
    expect(html()).toContain(B.restart)
    expect(html()).not.toContain('Its log is in')
  })

  it('a page loaded again asks the window, and shows it when the backend had crashed', async () => {
    tauri.stopped = async () => ({ crashed: true, log: LOG })
    await checkBackend()
    expect(tauri.asked).toEqual(['backend_stopped'])
    expect(backendStopped()?.log).toBe(LOG)
  })

  it('shows nothing when the backend runs, or the window shell is too old to say', async () => {
    tauri.stopped = async () => null
    await checkBackend()
    tauri.stopped = async () => { throw new Error('command backend_stopped not found') }
    await checkBackend()
    expect(backendStopped()).toBeNull()
  })

  it('is drawn over every screen, outside the app', () => {
    expect(main).toMatch(/<PageBoundary whole><App \/><\/PageBoundary>[\s\S]*<BackendStopped \/>/)
    expect(banner).toContain('onClick={restart}')
    expect(banner).toContain('restartBackend(reload)')
  })

  it('has no dashes in what it says', () => {
    for (const text of Object.values(B)) expect(text).not.toMatch(/[–—]/)
  })
})

describe('Restart', () => {
  it('asks the window for a new backend, then loads the page again', async () => {
    tauri.restart = async () => undefined
    const reload = vi.fn()
    await restartBackend(reload)
    expect(tauri.asked).toEqual(['backend_restart'])
    expect(reload).toHaveBeenCalledOnce()
  })

  it('loads nothing again when the new one could not start, and says why', async () => {
    tauri.restart = async () => { throw new Error('the backend (hpc-hub-backend) could not start') }
    const reload = vi.fn()
    await expect(restartBackend(reload)).rejects.toThrow('could not start')
    expect(reload).not.toHaveBeenCalled()
  })

  it('is never done by itself: only the button restarts', () => {
    backendEnded({ crashed: true, log: LOG })
    html()
    expect(tauri.asked).not.toContain('backend_restart')
  })
})

// last: once the backend is gone, every later call in this file fails
describe('calls once the backend is gone', () => {
  it('answer as before while it runs', async () => {
    expect(await call('jobs.list', { cluster: 'wulver' })).toBe('n0042')
  })

  it('a call still waiting fails at once with a clear error, kept for a report', async () => {
    tauri.answer = false  // sent, but the backend dies before it answers
    const waiting = call('jobs.list', { cluster: 'wulver' })
    const other = call('files.places', { cluster: 'wulver' })
    await new Promise((r) => setTimeout(r, 0))
    tauri.close({ crashed: true, log: LOG })
    await expect(waiting).rejects.toMatchObject({ message: B.call, kind: 'backend-stopped' })
    await expect(other).rejects.toThrow(B.call)
    expect(failureFor(B.call)?.method).toBe('files.places')
    expect(backendStopped()).toEqual({ crashed: true, log: LOG })
  })

  it('a new call fails at once without being sent', async () => {
    tauri.asked = []
    await expect(call('jobs.list', { cluster: 'wulver' })).rejects.toThrow(B.call)
    await expect(notify('pty.write', { data: 'ls' })).rejects.toThrow(B.call)
    expect(tauri.asked).toEqual([])
  })
  // a fresh copy of the modules: the one above has heard its backend is gone (keep this test last)
  it('a stop on purpose fails waiting calls too, but shows no banner', async () => {
    vi.resetModules()
    const rpc = await import('../../rpc')
    const store = await import('./backendGone')
    tauri.answer = false
    const waiting = rpc.call('jobs.list', { cluster: 'wulver' })
    await new Promise((r) => setTimeout(r, 0))
    tauri.close({ crashed: false, log: LOG })
    await expect(waiting).rejects.toThrow(B.call)
    expect(store.backendStopped()).toBeNull()
  })
})

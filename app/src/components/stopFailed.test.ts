// Stop on a job HPC Hub started whose scancel didn't go through (the connection dropped, Slurm busy): the backend's
// StopFailed comes back, and the app says "Couldn't stop job 12345. It may still be running." with Try again, which
// stops it once more. The screen never shows it stopped (2026-12-07: it did while the job ran on, using SUs).
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { en } from '../i18n'
import phoneCard from '../../../mobile/src/parts/ClusterCard.tsx?raw'
import footer from './app/FooterLine.tsx?raw'
import card from './ClusterCard.tsx?raw'
import compute from './clusters/ComputeDialog.tsx?raw'
import { sayStopFailed, stopFailedJob } from './stopFailed'
import { getWatch, stopVscode, watchVscode } from './tools/run'
import progress from './tools/VsCodeProgress.tsx?raw'
import type { ToastOptions } from './useToast'

const calls = vi.hoisted(() => ({ fn: vi.fn() }))
vi.mock('../rpc', () => ({ call: calls.fn, on: () => () => {} }))
vi.mock('./terminals/banners', () => ({ addBanner: () => {} }))
vi.mock('./terminals/xterm', () => ({ copyText: () => {} }))
vi.mock('./app/openLink', () => ({ openLink: () => {} }))

const WORDS = "Couldn't stop job 12345. It may still be running."
// as rpc.ts makes it from the backend's answer: its words, kind and details
const stopFailed = () => Object.assign(new Error(WORDS), { kind: 'stop-failed', details: { job: '12345' } })

function toasts() {
  const shown: { text: string; options?: ToastOptions }[] = []
  const toast = (text: string, options?: ToastOptions) => { shown.push({ text, options }); return () => {} }
  return { shown, toast }
}

beforeEach(() => { calls.fn.mockReset() })

describe('a stop that failed', () => {
  it('says the job may still be running, with Try again, and stays until closed', () => {
    const { shown, toast } = toasts()
    sayStopFailed(toast, stopFailed(), () => {})
    expect(shown).toHaveLength(1)
    expect(shown[0].text).toBe(WORDS)
    expect(shown[0].options?.kind).toBe('error')  // an error toast stays until closed
    expect(shown[0].options?.action?.label).toBe(en.common.retry)
    expect(en.common.retry).toBe('Try again')
  })

  it('Try again stops it once more, with the job it could not stop', () => {
    const { shown, toast } = toasts()
    const again = vi.fn()
    sayStopFailed(toast, stopFailed(), again)
    expect(again).not.toHaveBeenCalled()
    shown[0].options!.action!.run()
    expect(again).toHaveBeenCalledWith('12345')
  })

  it('Try again that fails again says so again', async () => {
    const { shown, toast } = toasts()
    const asked: unknown[][] = []
    const call = (...args: unknown[]) => { asked.push(args); return Promise.reject(stopFailed()) }
    const stop = (): Promise<unknown> => call('clusters.release_node', { cluster: 'wulver' })
      .catch((e: unknown) => sayStopFailed(toast, e, stop))
    await stop()
    shown[0].options!.action!.run()
    await vi.waitFor(() => expect(shown).toHaveLength(2))
    expect(asked).toEqual([['clusters.release_node', { cluster: 'wulver' }], ['clusters.release_node', { cluster: 'wulver' }]])
    expect(shown[1].text).toBe(WORDS)
    expect(shown[1].options?.action?.label).toBe('Try again')
  })

  it('any other failure is said as before, with no Try again', () => {
    const { shown, toast } = toasts()
    sayStopFailed(toast, new Error('Connect to Wulver first'), () => {})
    expect(shown).toEqual([{ text: 'Connect to Wulver first', options: undefined }])
    expect(stopFailedJob(new Error('x'))).toBeNull()
    const other = vi.fn()
    sayStopFailed(toast, new Error('x'), () => {}, other)
    expect(other).toHaveBeenCalled()
  })

  it("the backend's words are in the one file of words", () => {
    expect(en.backend.jobs.stopFailed).toBe("Couldn't stop job {job}. It may still be running.")
  })
})

describe('VS Code whose stop failed', () => {
  it('is not shown as stopped: its window keeps the job', async () => {
    calls.fn.mockImplementation((method: string) =>
      method === 'tools.vscode_stop' ? Promise.reject(stopFailed()) : new Promise(() => {}))
    watchVscode('wulver', 'Wulver', '12345', '~', 'browser', false)
    await expect(stopVscode('wulver', '12345')).rejects.toMatchObject({ message: WORDS, kind: 'stop-failed' })
    expect(getWatch('wulver')?.job).toBe('12345')
  })

  it('says so with Try again, and leaves the window open', () => {
    expect(progress).toContain('stopFailed(e, stop)')
    expect(progress).toContain('stopFailed(e, stopAndChange)')
    const stop = progress.slice(progress.indexOf('async function stop()'), progress.indexOf('async function stopAndChange'))
    expect(stop.indexOf('onClose()')).toBeLessThan(stop.indexOf('catch'))  // only once it stopped
  })
})

describe('Release node, Stop waiting and cancelling a waiting request', () => {
  it('say a failed stop with Try again, on the computer and the phone', () => {
    for (const src of [card, phoneCard]) {
      expect(src).toContain('sayStopFailed(toast, e, () => run(method')
      expect(src).toContain("call('clusters.stop_waiting'")
      expect(src).toContain('sayStopFailed(toast, e, (job) => stopWaiting({ job }))')
      expect(src).toContain("s.state === WAITING ? stopWaiting() : run('clusters.cancel')")
    }
    expect(footer).toContain('sayStopFailed(toast, e, () => run(method))')
    expect(compute).toContain('sayStopFailed(toast, e, () => cancelWaiting(job))')
  })
})

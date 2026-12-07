// A notification that could not be shown left no trace: each caller let it go (.catch(() => {})), so "I was never
// told my job ended" could not be looked into (2026-12-06). notify() now keeps why, and never fails its caller.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { caughtLines, forgetAll } from '../report/recent'
import { notify, setNotifier } from './notify'

vi.mock('../../rpc', () => ({ call: vi.fn(), on: vi.fn() }))
vi.mock('./platform', () => ({ inTauri: false }))

afterEach(() => { setNotifier(null); forgetAll() })

describe('notify', () => {
  it('a notification that could not be shown is kept for a report, with its kind and why', async () => {
    setNotifier(async () => { throw new Error('notifications are off for HPC Hub') })
    await expect(notify('Job 42 ended', 'train', { kind: 'job', page: 'jobs' })).resolves.toBeUndefined()
    expect(caughtLines().at(-1)).toContain('Could not show a notification (job): notifications are off for HPC Hub')
  })
  it('one that was shown leaves no line', async () => {
    const shown = vi.fn(async () => {})
    setNotifier(shown)
    await notify('Connected', 'Wulver', { kind: 'connected', page: 'clusters' })
    expect(shown).toHaveBeenCalledOnce()
    expect(caughtLines()).toEqual([])
  })
})

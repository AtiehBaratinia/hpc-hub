// 2026-11-29 reports: clicking a path in the agent's reply opens it in Code; only then is the cluster asked
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { call } from '../../rpc'
import { openSpot } from './openSpot'

vi.mock('../../rpc', () => ({ call: vi.fn() }))
const rpc = vi.mocked(call)

describe('a clicked path opens in Code', () => {
  const go = vi.fn(), say = vi.fn()
  beforeEach(() => { rpc.mockReset(); go.mockReset(); say.mockReset() })

  it('a file opens in a tab on the same cluster, at its line', async () => {
    rpc.mockResolvedValueOnce([{ path: '/home/jdoe/survey/src/app.py', exists: true }])
    await openSpot('n0042', '/home/jdoe/survey', { path: 'src/app.py', line: 12 }, go, say)
    expect(rpc).toHaveBeenCalledWith('code.stat', { cluster: 'n0042', paths: ['/home/jdoe/survey/src/app.py'] })
    expect(go).toHaveBeenCalledWith('code', { cluster: 'n0042', path: '/home/jdoe/survey/src/app.py', line: '12' })
    expect(say).not.toHaveBeenCalled()
  })

  it('a folder opens as the file tree', async () => {
    rpc.mockResolvedValueOnce([{ path: '/project/lab/jdoe', exists: false }]).mockResolvedValueOnce({ entries: [] })
    await openSpot('n0042', '', { path: '/project/lab/jdoe' }, go, say)
    expect(rpc).toHaveBeenLastCalledWith('files.list', { cluster: 'n0042', path: '/project/lab/jdoe' })
    expect(go).toHaveBeenCalledWith('code', { cluster: 'n0042', folder: '/project/lab/jdoe' })
  })

  it('nothing there: a short note, and Code stays closed', async () => {
    rpc.mockResolvedValueOnce([{ path: '~/gone.txt', exists: false }]).mockRejectedValueOnce(new Error('No such file'))
    await openSpot('n0042', '', { path: '~/gone.txt' }, go, say)
    expect(say).toHaveBeenCalledWith('No file or folder at ~/gone.txt')
    expect(go).not.toHaveBeenCalled()
  })

  it('a cluster that is not connected says so', async () => {
    rpc.mockRejectedValueOnce(new Error('Connect to Wulver first'))
    await openSpot('n0042', '', { path: '~/a.py' }, go, say)
    expect(say).toHaveBeenCalledWith('Connect to Wulver first')
    expect(go).not.toHaveBeenCalled()
  })
})

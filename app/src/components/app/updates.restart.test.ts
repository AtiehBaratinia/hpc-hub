// 2026-12-04 owner: "when the app get update, it won't open auto". After installing, the window's own restart
// (restart_app: on Linux the new copy starts once this one has quit); Tauri's in an older window without it.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ invoke: vi.fn(), relaunch: vi.fn(async () => {}) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: h.invoke }))
vi.mock('@tauri-apps/plugin-process', () => ({ relaunch: h.relaunch }))
vi.mock('../../rpc', () => ({ call: vi.fn() }))
vi.mock('./platform', () => ({ inTauri: true }))

import { restartApp } from './updates'

beforeEach(() => { h.invoke.mockReset(); h.relaunch.mockClear() })

describe('restartApp', () => {
  it('asks the window to restart', async () => {
    h.invoke.mockResolvedValue(undefined)
    await restartApp()
    expect(h.invoke).toHaveBeenCalledWith('restart_app')
    expect(h.relaunch).not.toHaveBeenCalled()
  })
  it("a window without it: Tauri's restart", async () => {
    h.invoke.mockRejectedValue(new Error('command restart_app not found'))
    await restartApp()
    expect(h.relaunch).toHaveBeenCalled()
  })
})

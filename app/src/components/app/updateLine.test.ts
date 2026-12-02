// Settings > Updates and help > Check for updates (2026-12-02, the cleaner Settings): the version you have, and the
// app's own update check (updates.ts) behind its button.
import { describe, expect, it } from 'vitest'

import { updateLine } from './updateLine'
import row from './UpdateRow.tsx?raw'

describe('Check for updates', () => {
  it('says the version you have, and after a check that it is the newest', () => {
    expect(updateLine({ kind: 'idle' }, '0.2.7')).toEqual({ sub: 'You have 0.2.7.', action: 'check' })
    expect(updateLine({ kind: 'none' }, '0.2.7')).toEqual({ sub: 'You have 0.2.7, the newest.', action: 'check' })
    expect(updateLine({ kind: 'none' }, '')).toEqual({ sub: 'You have the newest version', action: 'check' })
    expect(updateLine({ kind: 'idle' }, '').sub).toBeUndefined()
  })

  it('waits while it checks or installs', () => {
    expect(updateLine({ kind: 'checking' }, '0.2.7')).toEqual({ sub: 'Checking…', action: 'busy' })
    expect(updateLine({ kind: 'installing', version: '0.2.8', notes: '' }, '0.2.7').action).toBe('busy')
  })

  it('a new version: Update opens the update window', () => {
    expect(updateLine({ kind: 'available', version: '0.2.8', notes: '' }, '0.2.7'))
      .toEqual({ sub: 'Version 0.2.8 is ready to install', action: 'update' })
    expect(updateLine({ kind: 'downloading', version: '0.2.8', notes: '', done: 1, total: 2 }, '0.2.7').action).toBe('update')
  })

  it("a check that failed says why, and can be tried again", () => {
    expect(updateLine({ kind: 'error', text: 'Could not check for updates: offline' }, '0.2.7'))
      .toEqual({ sub: 'Could not check for updates: offline', action: 'check' })
    expect(updateLine({ kind: 'error', text: 'The update didn\'t install: x.', version: '0.2.8' }, '0.2.7').action).toBe('update')
  })

  it("the button is the app's own check, and Update opens the update window", () => {
    expect(row).toContain('onClick={() => void checkUpdates()}')
    expect(row).toContain("{t('app.settings.checkNow')}")
    expect(row).toContain('onOpen(); openUpdateDialog()')
    expect(row).toContain("call<{ version: string; fix?: number | null }>('app.version')")
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../rpc', () => ({ call: vi.fn() }))
vi.mock('./platform', () => ({ inTauri: true }))

import { en } from '../../i18n'
import { call } from '../../rpc'
import rpc from '../../rpc.ts?raw'
import lib from '../../../src-tauri/src/lib.rs?raw'
import checker from './UpdateDialog.tsx?raw'
import updates from './updates.ts?raw'
import { forgetUnfinished, missingMethod, onUnfinished, unfinished, unfinishedNote, unfinishedUpdate } from './unfinishedUpdate'

// 2026-11-23: the installer couldn't replace hpc-hub-backend.exe, Ignore was pressed, and quick fixes then failed
// with "a file it shouldn't: fix.json"
describe('unfinishedNote', () => {
  it('says so when the backend program is another version than the window', () => {
    const note = unfinishedNote({ version: '0.2.7-beta.62', build: '0.2.7-beta.61' })
    expect(note).toContain("didn't finish")
    expect(note).toContain('0.2.7-beta.61')
    expect(note).toContain('Install again')
  })
  it('says nothing for the same version, with a quick fix or not', () => {
    expect(unfinishedNote({ version: '0.2.7-beta.62', build: '0.2.7-beta.62' })).toBeNull()
    expect(unfinishedNote({ version: '0.2.7-beta.62', build: '0.2.7-beta.62', fix: 3 })).toBeNull()
  })
  it('says nothing for a backend run from source (build "")', () => {
    expect(unfinishedNote({ version: '0.2.7-beta.62', build: '' })).toBeNull()
  })
  // 2026-12-03, a Windows tester: four updates left a backend from before builds said what they were
  it('says so for a backend too old to say what it was built as', () => {
    expect(unfinishedNote({ version: '0.2.9-beta.81' })).toContain('older version')
  })
})

describe('the update that did not finish, from what the backend answers', () => {
  beforeEach(() => forgetUnfinished())

  it('a method the backend does not have means it is older than the window: told once', () => {
    const seen: string[] = []
    onUnfinished((n) => seen.push(n))
    missingMethod('workspace.read')
    missingMethod('workspace.list')
    expect(seen).toHaveLength(1)
    expect(seen[0]).toContain("didn't finish")
    expect(unfinished()).toBe(seen[0])
  })

  it('a window that opens the note later still gets it', () => {
    missingMethod('workspace.read')
    const seen: string[] = []
    onUnfinished((n) => seen.push(n))
    expect(seen).toHaveLength(1)
  })

  it('app.version with an older build counts too', async () => {
    vi.mocked(call).mockResolvedValueOnce({ version: '0.2.9-beta.81', build: '0.2.6' })
    expect(await unfinishedUpdate()).toContain('0.2.6')
    expect(unfinished()).toContain('0.2.6')
  })

  it('the note offers Install again, and every word is in the text file', () => {
    expect(checker).toContain("action: { label: t('app.update.again'), run: () => { void reinstall() } }")
    expect(checker).not.toContain('openLink(RELEASES) } } })')  // the download page offers the release, not the beta
    for (const k of ['unfinished', 'unfinishedOlder', 'again', 'againNotes', 'againNone'])
      expect((en.app.update as Record<string, string>)[k], k).toBeTruthy()
  })

  it('the window hears about -32601 from every call', () => {
    expect(rpc).toContain('if (m.error.code === -32601) missingMethod(w.method)')
  })

  it('Check for updates offers this version again instead of "newest" over an old backend', () => {
    expect(updates).toContain('found = await newest() ?? (unfinished() ? await again() : null)')
    expect(lib).toContain('.version_comparator(|current, remote| remote.version >= current)')
    expect(lib).toMatch(/check_beta_update,\s*check_reinstall,/)
  })
})

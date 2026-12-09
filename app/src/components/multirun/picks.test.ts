// The Turbo window's rows: their order, the account and QoS on each, the picker read again after a connect, and
// what goes back to the backend.
import { describe, expect, it } from 'vitest'

import type { PickRow } from '../../types/multirun'
import { merged, moved, picked, qosChoices, withAccount } from './picks'

const row = (id: string, rank: number, extra: Partial<PickRow> = {}): PickRow => ({
  id, name: id, connected: true, here: false, use: true, rank, folder: `~/proj`, agent: 'claude', known: true,
  account: 'abc123', qos: 'normal', free_qos: ['low'], cores: 128, memory_gb: 500,
  accounts: [{ name: 'abc123', qos: ['low', 'normal', 'high'], default_qos: 'normal', ended: '' },
    { name: 'ab12', qos: ['normal'], default_qos: 'normal', ended: '' },
    { name: '2025-fall-cs-100-jdoe', qos: ['course'], default_qos: '', ended: 'fall 2025' }],
  ...extra })

describe('the Turbo window', () => {
  it('moves a cluster up or down, and the ranks follow', () => {
    const rows = [row('wulver', 1), row('yale', 2), row('sdsc', 3)]
    const up = moved(rows, 2, -1)
    expect(up.map((r) => [r.id, r.rank])).toEqual([['wulver', 1], ['sdsc', 2], ['yale', 3]])
    expect(moved(rows, 0, -1)).toBe(rows)  // the first can't go higher
    expect(moved(rows, 2, 1)).toBe(rows)
  })

  it('offers a QoS only where the account has more than one', () => {
    expect(qosChoices(row('wulver', 1))).toEqual(['low', 'normal', 'high'])
    expect(qosChoices(row('wulver', 1, { account: 'ab12' }))).toEqual([])
    expect(qosChoices(row('sdsc', 1, { known: false, accounts: [], account: '' }))).toEqual([])
  })

  it("takes another account's own default QoS, never a course one on its own", () => {
    expect(withAccount(row('wulver', 1, { qos: 'high' }), 'ab12').qos).toBe('normal')
    expect(withAccount(row('wulver', 1, { account: 'ab12' }), 'abc123').qos).toBe('normal')  // normal is there too
    expect(withAccount(row('wulver', 1), '2025-fall-cs-100-jdoe').qos).toBe('')
  })

  it('keeps what you changed when a cluster connects and its row fills in', () => {
    const old = [row('yale', 1, { use: false, agent: 'codex', folder: '/scratch/jdoe/p', qos: 'high' }),
      row('sdsc', 2, { connected: false, known: false, account: '', qos: '', accounts: [] }), row('wulver', 3)]
    const fresh = [row('wulver', 1), row('yale', 2), row('sdsc', 3, { account: 'abc123', qos: 'normal' }), row('new', 4)]
    const got = merged(old, fresh)
    expect(got.map((r) => [r.id, r.rank])).toEqual([['yale', 1], ['sdsc', 2], ['wulver', 3], ['new', 4]])
    expect(got[0]).toMatchObject({ use: false, agent: 'codex', folder: '/scratch/jdoe/p', qos: 'high' })
    expect(got[1]).toMatchObject({ connected: true, known: true, account: 'abc123', qos: 'normal' })
  })

  it('sends the ticked clusters in their order, always with the chat’s own', () => {
    const rows = [row('yale', 1, { use: false }), row('wulver', 2, { here: true, use: false, folder: '/home/jdoe/proj ' }),
      row('sdsc', 3, { agent: 'codex', qos: 'high' })]
    expect(picked(rows)).toEqual([
      { id: 'wulver', rank: 1, folder: '/home/jdoe/proj', account: 'abc123', qos: 'normal', agent: 'claude' },
      { id: 'sdsc', rank: 2, folder: '~/proj', account: 'abc123', qos: 'high', agent: 'codex' }])
  })
})

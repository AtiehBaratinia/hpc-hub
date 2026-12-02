import { afterEach, describe, expect, it } from 'vitest'

import { en, fromWire, setLanguage, t } from '../i18n'
import card from './ClusterCard.tsx?raw'
import { dropped } from './clusters/dropped'
import panel from './clusters/NotConnected.tsx?raw'

// A connection lost after the laptop slept is not a failed sign-in: the card says Dropped (or that it is waiting
// for the network to connect again by itself), offers Reconnect, and has no Report link.
afterEach(() => setLanguage('en', en))

describe('a dropped connection', () => {
  it('is told apart from a failed sign-in', () => {
    expect(dropped({ id: 'wulver', state: 'Error', detail: 'Connection lost' })).toBe(true)
    expect(dropped({ id: 'wulver', state: 'Error', detail: 'Permission denied (publickey)' })).toBe(false)
    expect(dropped({ id: 'wulver', state: 'Connected', detail: 'Connection lost' })).toBe(false)
    expect(dropped(undefined)).toBe(false)
  })

  it('is told apart in another language too: the detail arrives translated (rpc.ts), not in English', () => {
    setLanguage('de', { backend: { connect: { lost: 'Verbindung verloren' } } })
    const detail = fromWire({ $t: 'backend.connect.lost', en: 'Connection lost' })
    expect(detail).toBe('Verbindung verloren')
    expect(dropped({ id: 'wulver', state: 'Error', detail })).toBe(true)
    expect(dropped({ id: 'wulver', state: 'Error', detail: 'Connection lost' })).toBe(false)  // English in German: not it
  })

  it('says it connects again by itself while it waits, and offers Reconnect', () => {
    expect(card).toContain("[t('clusters.card.status.waitingNetwork'), 'busy']")
    expect(t('clusters.card.status.waitingNetwork')).toBe('Waiting for the network')
    expect(card).toContain("s.reconnecting ? 'clusters.card.droppedReconnecting'")
    expect(t('clusters.card.droppedReconnecting', { detail: 'Connection lost' }))
      .toContain('connects again by itself once the network is back')
    expect(card).toContain("dropped(s) ? t('clusters.card.reconnect')")
    expect(card).toContain('!dropped(s) && <ReportLink')
    expect(panel).toContain('session?.reconnecting')
    expect(panel).toContain('isDropped(session)')
  })
})

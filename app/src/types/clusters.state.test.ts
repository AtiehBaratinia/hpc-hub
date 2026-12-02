import { afterEach, describe, expect, it } from 'vitest'

import card from '../components/ClusterCard.tsx?raw'
import footer from '../components/app/FooterLine.tsx?raw'
import picker from '../components/clusters/ClusterPicker.tsx?raw'
import notConnected from '../components/clusters/NotConnected.tsx?raw'
import phoneCard from '../../../mobile/src/parts/ClusterCard.tsx?raw'
import { en, setLanguage } from '../i18n'
import { BUSY, DUO, stateLabel, WAITING, type State } from './clusters'

// A session's state is the backend's identifier (hpc_hub/connect/state.py): the app compares it as it comes and
// shows it through stateLabel, in the app's language.
afterEach(() => setLanguage('en', en))

const STATES: State[] = ['Disconnected', 'Connecting VPN', 'Signing in', 'Approve Duo on your phone',
  'Requesting compute node', 'Connected', 'Disconnecting', 'Error']

describe('a session state', () => {
  it('reads in English as the backend names it', () => {
    for (const s of STATES) expect(stateLabel(s)).toBe(s)
  })
  it('is shown in another language, and still compared as the backend sends it', () => {
    setLanguage('xx', { clusters: { state: { signingIn: 'Anmelden', requestingNode: 'Knoten anfordern' } } })
    expect(stateLabel('Signing in')).toBe('Anmelden')
    expect(stateLabel(WAITING)).toBe('Knoten anfordern')
    expect(stateLabel('Disconnecting')).toBe('Disconnecting')  // a text the language lacks stays English
    expect(BUSY).toContain('Signing in')
    expect(DUO).toBe('Approve Duo on your phone')
  })
  it('a state from a newer backend is shown as it comes', () => expect(stateLabel('Warming up')).toBe('Warming up'))
  it('is shown through stateLabel wherever a raw state was shown', () => {
    expect(card).toContain('stateLabel(s.state)')
    expect(phoneCard).toContain('stateLabel(s.state)')
    expect(footer).toContain('stateLabel(s.state)')
    expect(picker).toContain('stateLabel(s.state)')
    expect(notConnected).toContain('stateLabel(session.state)')
    for (const src of [card, phoneCard]) expect(src).not.toContain("'Requesting compute node'")
  })
})

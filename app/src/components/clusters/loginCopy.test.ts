import { afterEach, describe, expect, it } from 'vitest'

import { en, setLanguage, t } from '../../i18n'
import { secondStep } from '../../types/clusters'
import { copy, KEY_HELP, KEY_TEST, keyHelp, keyLine, keyTestText, rememberShort, shortName, who } from './loginCopy'

afterEach(() => setLanguage('en', en))

describe('shortName', () => {
  it('cuts the org in brackets', () => expect(shortName({ name: 'Wulver (NJIT)' })).toBe('Wulver'))
  it('prefers the short name', () => expect(shortName({ name: 'Yale Bouchet', short: 'Yale' })).toBe('Yale'))
  it('remembers short names by full name', () => {
    rememberShort([{ name: 'SDSC Expanse', short: 'SDSC' }])
    expect(shortName({ name: 'SDSC Expanse' })).toBe('SDSC')
  })
})

describe('who', () => {
  it('names the org first', () => expect(who({ name: 'Wulver (NJIT)', org: 'NJIT' })).toBe('NJIT'))
  it('falls back to the short name', () => expect(who({ name: 'Wulver (NJIT)' })).toBe('Wulver'))
})

describe('copy', () => {
  it('fills the cluster in', () => expect(copy.signIn({ name: 'Wulver (NJIT)' })).toBe('Sign in to Wulver (NJIT)'))
  it('uses the cluster key guide, else the default', () => {
    expect(keyHelp({ key_help: 'https://example.edu/keys' })).toBe('https://example.edu/keys')
    expect(keyHelp({})).toBe(KEY_HELP)
  })
  it('says the second step', () => {
    expect(secondStep({ second_factor: 'code' })).toBe("You'll need a code from your authenticator app.")
    expect(secondStep({})).toBe('')  // Duo needs no words
  })
  it('is read when shown, so it comes in the language the app is in', () => {
    setLanguage('xx', { clusters: { login: { usernameHint: 'z.B. ab123', signIn: 'Bei {name} anmelden' } } })
    expect(copy.usernameHint).toBe('z.B. ab123')
    expect(copy.signIn({ name: 'Wulver' })).toBe('Bei Wulver anmelden')
    expect(copy.password).toBe('Password')  // a text the language lacks stays English
  })
})

describe('the sign-in test', () => {
  it('has words for each reason the backend gives', () => {
    for (const key of Object.values(KEY_TEST)) expect(t(key)).not.toBe(key)
    expect(keyTestText({ ok: false, kind: 'wait', text: '', reason: 'not_yet' }, 'Yale'))
      .toBe("Yale hasn't picked up your key yet. It can take up to 10 minutes.")
    expect(keyTestText({ ok: false, kind: 'error', text: '', reason: 'unfinished', last: '' }, 'Yale'))
      .toBe("That didn't finish:")
  })
  it('says it in the app language, and the backend words for a reason it does not know', () => {
    setLanguage('xx', { clusters: { login: { test: { noVpn: '{who} nur im VPN' } } } })
    expect(keyTestText({ ok: false, kind: 'error', text: 'x', reason: 'no_vpn' }, 'Yale')).toBe('Yale nur im VPN')
    // @ts-expect-error a reason from a newer backend
    expect(keyTestText({ ok: false, kind: 'error', text: 'Something new', reason: 'new' }, 'Yale')).toBe('Something new')
  })
  it('names where the key came from, on the phone too', () => {
    expect(keyLine('found', 'id_ed25519')).toBe('Found on this computer (id_ed25519)')
    expect(keyLine('found', 'id_ed25519', true)).toBe('Found on this phone (id_ed25519)')
    expect(keyLine('made', 'id_ed25519', true)).toBe('Made just now (id_ed25519)')
  })
})

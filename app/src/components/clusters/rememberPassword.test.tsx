// Remember password (2026-12-03, the owner: "some users don't feel safe saving their password, so we want to make it
// optional"): off on a new install, so first-time setup asks for the username only; a switch on Settings' Advanced
// page turns it on, and turning it off asks before it removes the saved passwords.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { en } from '../../i18n'
import type { Cluster, Logins } from '../../types/clusters'
import { phoneLogin } from '../app/phoneLogins'
import prefs from '../app/Preferences.tsx?raw'
import { LAYOUT, pageOf } from '../app/settingsPages'
import step from '../app/onboarding/LoginStep.tsx?raw'
import question from './QuestionDialog.tsx?raw'
import { LoginFields } from './LoginFields'
import type { Login } from './useLogin'

vi.hoisted(() => { (globalThis as { window?: unknown }).window ??= globalThis })  // platform.ts looks at window
vi.mock('../../rpc', () => ({ call: () => Promise.reject(new Error('not in tests')), on: () => () => {} }))
vi.mock('./store', () => ({ useClusters: () => ({ clusters: [], sessions: {} }) }))

const DELTA = { id: 'delta', name: 'Delta', username_label: 'Username' } as Cluster
const login = (remember: boolean) => ({
  saved: null, loaded: true, failed: '', user: 'jdoe', password: '', remember, usePassword: false, changed: false,
  setSaved: () => {}, setUser: () => {}, setPassword: () => {}, setRemember: () => {}, setUsePassword: () => {},
  save: () => Promise.resolve(),
}) as unknown as Login
const html = (remember: boolean, setup: boolean) =>
  renderToStaticMarkup(<LoginFields cluster={DELTA} login={login(remember)} setup={setup} />).replaceAll('&#x27;', "'")

describe('first-time setup', () => {
  it('asks for the username only while passwords are not remembered (a new install)', () => {
    const out = html(false, true)
    expect(out).toContain('jdoe')
    expect(out).not.toContain('type="password"')
    expect(out).not.toContain('role="switch"')  // the switch lives in Settings > Advanced
    expect(out).toContain(en.clusters.loginFields.notSavedNote)
  })

  it('asks for the password as before when passwords are remembered', () => {
    expect(html(true, true)).toContain('type="password"')
  })

  it("is the step that says it's setup", () => {
    expect(step).toContain('onPortal={() => setPortal(true)} setup />')
  })

  it("a cluster's own sign-in settings keep the password box and its switch", () => {
    const out = html(false, false)
    expect(out).toContain('type="password"')
    expect(out).toContain('role="switch"')
  })
})

describe('Settings > Advanced > Remember password', () => {
  it('is a switch on the Advanced page, in a Passwords section of its own', () => {
    expect(pageOf('rememberPassword')).toBe('advanced')
    expect(LAYOUT.find((s) => s.rows.includes('rememberPassword'))?.title).toBe('app.settings.passwords')
    expect(en.app.settings.rememberPassword).toBe('Remember password')
  })

  it('reads and saves the setting in the backend, and asks before removing the saved passwords', () => {
    expect(prefs).toContain("call<{ on: boolean }>('logins.remember')")
    expect(prefs).toContain("call<{ on: boolean }>('logins.set_remember', { on })")
    expect(prefs).toContain("(on) => (on ? setRemembered(true) : setInner('removePasswords'))")
    expect(prefs).toMatch(/inner === 'removePasswords' && <ConfirmDialog title=\{t\('app\.settings\.removeSavedTitle'\)\}/)
    expect(en.app.settings.removeSavedTitle).toBe('Remove the saved passwords from this computer?')
    expect(en.app.settings.removeSavedBody).toContain('keeps your usernames')
  })

  it('says where the password is kept when it is asked for', () => {
    expect(question).toContain('{q.note && <p')
  })
})

describe('the phone', () => {
  it('gets the username only when no password is saved, and asks for it there', () => {
    const saved: Logins = { ssh: { username: 'jdoe', password: false }, vpn: { username: '', password: false } }
    const p = phoneLogin(DELTA, saved)
    expect([p.kind, p.username, p.password]).toEqual(['user', 'jdoe', false])
    expect(en.app.settings.phonePage.userNote).toBe('Your phone gets your username and asks for your password.')
  })
})

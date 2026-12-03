// A password is saved only when you ask (2026-12-03, the owner: "some users don't feel safe saving their password"):
// first-time setup asks for the username only; Connect's password question has a Remember my password box, unchecked
// at first; a cluster's sign-in settings have Forget saved password, and no Remember password switch any more.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { en } from '../../i18n'
import type { Cluster, Logins, Question } from '../../types/clusters'
import { phoneLogin } from '../app/phoneLogins'
import prefs from '../app/Preferences.tsx?raw'
import { LAYOUT } from '../app/settingsPages'
import step from '../app/onboarding/LoginStep.tsx?raw'
import phoneForm from '../../../../mobile/src/parts/clusters/LoginForm.tsx?raw'
import phoneQuestions from '../../../../mobile/src/parts/Questions.tsx?raw'
import phoneWelcome from '../../../../mobile/src/parts/Welcome.tsx?raw'
import { askAnswer } from './askAnswer'
import { LoginFields } from './LoginFields'
import part from './settings/LoginPart.tsx?raw'
import question from './QuestionDialog.tsx?raw'
import type { Login } from './useLogin'
import wrong from './WrongPasswordDialog.tsx?raw'

vi.hoisted(() => { (globalThis as { window?: unknown }).window ??= globalThis })  // platform.ts looks at window
vi.mock('../../rpc', () => ({ call: () => Promise.reject(new Error('not in tests')), on: () => () => {} }))
vi.mock('./store', () => ({ useClusters: () => ({ clusters: [], sessions: {} }) }))

const DELTA = { id: 'delta', name: 'Delta', username_label: 'Username' } as Cluster
const logins = (password: boolean): Logins => ({ ssh: { username: 'jdoe', password }, vpn: { username: '', password: false } })
const login = (saved: boolean) => ({
  saved: logins(saved), loaded: true, failed: '', user: 'jdoe', password: '', usePassword: false, changed: false,
  setSaved: () => {}, setUser: () => {}, setPassword: () => {}, setUsePassword: () => {}, save: () => Promise.resolve(),
}) as unknown as Login
const html = (saved: boolean, setup: boolean) =>
  renderToStaticMarkup(<LoginFields cluster={DELTA} login={login(saved)} setup={setup} />).replaceAll('&#x27;', "'")

describe('first-time setup', () => {
  it('asks for the username only', () => {
    const out = html(false, true)
    expect(out).toContain('jdoe')
    expect(out).not.toContain('type="password"')
    expect(out).toContain(en.clusters.loginFields.notSavedNote)
    expect(step).toContain('onPortal={() => setPortal(true)} setup />')
  })

  it('on the phone too', () => {
    expect(phoneWelcome).toContain('onTested={setWorks} setup />')
    expect(phoneForm).toContain("{!(setup && !saved) && <Field label={copy.password}")
  })
})

describe("a cluster's sign-in settings", () => {
  it('have no Remember password switch, on the computer or the phone', () => {
    for (const out of [html(false, false), html(true, false)]) expect(out).not.toContain('role="switch"')
    expect(phoneForm).not.toContain('ToggleRow')
    expect(JSON.stringify(en)).not.toContain('"Remember password"')
  })

  it('say the password is asked when you connect, or that one is saved', () => {
    expect(html(false, false)).toContain(`placeholder="${en.clusters.loginFields.askedOnConnect}"`)
    expect(html(true, false)).toContain(en.clusters.login.passwordNote)
  })

  it('have Forget saved password only when one is saved, asked first, keeping the username', () => {
    expect(en.clusters.login.forget).toBe('Forget saved password')
    expect(part).toContain(': !!login.saved?.ssh.password) && (')
    expect(en.clusters.login.forgetBody).toContain('stays')
  })

  it('Settings has no Remember password switch any more (the box at Connect does it)', () => {
    expect(LAYOUT.flatMap((s) => s.rows as string[])).not.toContain('rememberPassword')
    expect(prefs).not.toContain('logins.remember')
  })
})

describe('Remember my password, when Connect asks for the password', () => {
  const asked = { remember: false } as Pick<Question, 'remember'>

  it('is unchecked at first, and the answer says whether it was checked', () => {
    expect(question).toContain('useState(!!q.remember)')
    expect(askAnswer(asked, 'pw-not-real', false)).toBe('{"password":"pw-not-real","remember":false}')
    expect(askAnswer(asked, 'pw-not-real', true)).toBe('{"password":"pw-not-real","remember":true}')
    expect(en.clusters.question.rememberPassword).toBe('Remember my password')
  })

  it("leaves another question's answer as typed", () => {
    expect(askAnswer({}, 'yes', true)).toBe('yes')
  })

  it('is on the phone too, unchecked at first', () => {
    expect(phoneQuestions).toContain('const [remember, setRemember] = useState(false)')
    expect(phoneQuestions).toContain('askAnswer(q, text, remember)')
  })

  it("the wrong-password window has it too: checked when the refused one was saved", () => {
    expect(wrong).toContain('const remember = kept ?? !!login.saved?.ssh.password')
    expect(wrong).toContain('await login.save(remember)')
  })
})

describe('the phone', () => {
  it('gets the username only when no password is saved, and asks for it there', () => {
    const p = phoneLogin(DELTA, logins(false))
    expect([p.kind, p.username, p.password]).toEqual(['user', 'jdoe', false])
    expect(en.app.settings.phonePage.userNote).toBe('Your phone gets your username and asks for your password.')
  })
})

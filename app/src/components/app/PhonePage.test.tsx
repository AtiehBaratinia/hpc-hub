// Settings' Phone page (2026-12-02, the owner's "make the phone tab better", hpc-hub-review/mockups/settings-phone.html):
// the card with the setup button, the three steps, what each saved cluster gives the phone, and Kept safe.
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { en } from '../../i18n'
import type { Cluster, Logins } from '../../types/clusters'
import { phoneLogin } from './phoneLogins'
import { PhonePageView } from './PhonePage'
import prefs from './Preferences.tsx?raw'
import { LAYOUT, pageOf, search, type Item } from './settingsPages'
import dialog from './PairPhoneDialog.tsx?raw'

// the page's reading of the saved logins needs the app's connection; these tests give it the logins themselves
vi.mock('../clusters/store', () => ({ useClusters: () => ({ clusters: [], sessions: {} }) }))
vi.mock('../../rpc', () => ({ call: () => Promise.reject(new Error('not in tests')) }))

const P = en.app.settings.phonePage
const cluster = (id: string, name: string, more: Partial<Cluster> = {}) => ({ id, name, ...more }) as Cluster
const saved = (password: boolean): Logins => ({ ssh: { username: 'jdoe', password }, vpn: { username: '', password: false } })
const none: Logins = { ssh: { username: '', password: false }, vpn: { username: '', password: false } }

const WULVER = phoneLogin(cluster('wulver', 'Wulver'), saved(true))
const YALE = phoneLogin(cluster('yale', 'Yale', { key_login: true }), saved(true), { id: 'yale', state: 'Connected', connected: true } as never)
const DELTA = phoneLogin(cluster('delta', 'Delta'), none)
const html = (logins = [WULVER, YALE, DELTA]) => renderToStaticMarkup(<PhonePageView logins={logins} onSetUp={() => {}} />)
  .replaceAll('&#x27;', "'")

describe('what each cluster gives the phone (the same check the setup window does)', () => {
  it('a cluster that takes keys gets its own key, ready once connected', () => {
    expect([YALE.kind, YALE.ready]).toEqual(['key', true])
    expect(phoneLogin(cluster('yale', 'Yale', { key_login: true }), saved(true)).ready).toBe(false)
  })
  it('else the saved password, else only the user name', () => {
    expect([WULVER.kind, WULVER.ready, WULVER.username]).toEqual(['password', true, 'jdoe'])
    expect(phoneLogin(cluster('wulver', 'Wulver'), saved(false)).kind).toBe('user')
  })
  it('nothing without a saved login, or when it could not be read', () => {
    expect(DELTA.kind).toBe('nothing')
    expect(phoneLogin(cluster('delta', 'Delta', { key_login: true }), null).kind).toBe('nothing')
  })
  it('the setup window reads it too, and lists only clusters with a login', () => {
    expect(dialog).toContain('usePhoneLogins(only)')
    expect(dialog).toContain("all.filter((p) => p.kind !== 'nothing')")
  })
})

describe('the Phone page', () => {
  it('shows the card, the three steps and Kept safe', () => {
    const page = html()
    for (const text of [P.title, P.intro, en.app.pairPhone.setUpTitle, P.how, P.step1, P.step1Note, P.step2, P.step2Note,
      P.step3, P.step3Note, P.gets, P.safe, P.safeQr, P.safeHides]) expect(page).toContain(text)
    expect(P.step1Note).toBe('iPhone is not ready yet.')
    expect(P.safeHides).toContain('after a minute')
    expect(page).not.toMatch(/href=/)  // no download link: there is none yet
  })

  it("lists each cluster with what the phone gets and why", () => {
    const page = html()
    const order = [`Wulver`, P.passwordNote, P.password, 'Yale', P.keyNote, P.key, 'Delta', P.nothingNote, P.nothing]
    const at = order.map((text) => page.indexOf(`>${text}<`))
    expect(at.every((i) => i > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(html([phoneLogin(cluster('wulver', 'Wulver'), saved(false))])).toContain(`>${P.user}<`)
    expect(html([phoneLogin(cluster('sdsc', 'SDSC', { key_login: true }), saved(false))])).toContain(P.keyConnectNote)
  })

  it('says when it is still looking, and when there are no clusters', () => {
    expect(renderToStaticMarkup(<PhonePageView logins={null} onSetUp={() => {}} />)).toContain(en.app.pairPhone.looking)
    expect(html([])).toContain(P.noClusters)
  })

  it('the button opens the setup window', () => {
    const onSetUp = vi.fn()
    const find = (n: ReactNode): ReactElement<{ onClick?: () => void; children?: ReactNode }> | undefined => {
      if (Array.isArray(n)) return n.map(find).find(Boolean)
      if (!isValidElement<{ onClick?: () => void; children?: ReactNode }>(n)) return undefined
      if (n.props.onClick && n.props.children === en.app.pairPhone.setUpTitle) return n
      return find(n.props.children)
    }
    find(PhonePageView({ logins: [], onSetUp }))!.props.onClick!()
    expect(onSetUp).toHaveBeenCalledOnce()
    expect(prefs).toContain("if (page === 'phone') return <PhonePage onSetUp={() => setInner('phone')} />")
    expect(prefs).toContain("{inner === 'phone' && <PairPhoneDialog onClose={() => setInner('')} />}")
  })

  it('no longer says the phone goes through this computer', () => {
    expect(en.app.settings.phoneNote).not.toContain('through this computer')
    expect(en.app.settings.phoneNote).toContain('by itself')
  })

  it('whole sentences, no dashes', () => {
    for (const text of [...Object.values(P), en.app.settings.phoneNote]) expect(text).not.toMatch(/[–—]/)
  })
})

describe('Search settings still finds the setup', () => {
  it('the row stays on the Phone page, opening the setup window', () => {
    expect(pageOf('pairPhone')).toBe('phone')
    expect(LAYOUT.find((s) => s.page === 'phone')!.rows).toEqual(['pairPhone'])
    expect(prefs).toContain("pairPhone: () => opens('pairPhone', t('app.pairPhone.setUpTitle'), () => setInner('phone'), "
      + "{ sub: t('app.settings.phoneNote') })")
  })
  it('by its label and its note', () => {
    const row: Item<string> = { key: 'pairPhone', words: `${en.app.pairPhone.setUpTitle} ${en.app.settings.phoneNote}`, node: '' }
    for (const q of ['phone', 'set up phone', 'QR']) {
      expect(search(q, [{ page: 'phone', items: [row] }]).map((p) => [p.page, p.items.map((i) => i.key)]))
        .toEqual([['phone', ['pairPhone']]])
    }
  })
})

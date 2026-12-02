// What the backend says arrives as keys (hpc_hub/core/text.py) and is put into the app's language as it arrives
import { afterEach, describe, expect, it } from 'vitest'

import { en, fromWire, isWire, setLanguage } from './i18n'
import source from './rpc.ts?raw'

afterEach(() => setLanguage('en', en))

const other = {
  backend: {
    vpn: { failed: 'Anmeldung fehlgeschlagen: {reason}', plain: 'Passwort abgelehnt' },
    files: { copied: { one: '{n} Datei nach {where}', other: '{n} Dateien nach {where}' } },
    card: { couldNot: '{name}: {error}' },
  },
}

describe('fromWire', () => {
  it('says it in the language the app is in, values and inner texts too', () => {
    setLanguage('de', other)
    expect(fromWire({ $t: 'backend.vpn.failed', v: { reason: 'Zeit' }, en: 'VPN sign-in failed: Zeit' }))
      .toBe('Anmeldung fehlgeschlagen: Zeit')
    expect(fromWire({ $t: 'backend.card.couldNot', en: '...', v: { name: 'Wulver',
      error: { $t: 'backend.vpn.plain', en: 'VPN rejected the password' } } })).toBe('Wulver: Passwort abgelehnt')
    expect(fromWire({ $t: 'backend.files.copied', n: 1, v: { where: 'Yale' }, en: '' })).toBe('1 Datei nach Yale')
    expect(fromWire({ $t: 'backend.files.copied', n: 3, v: { where: 'Yale' }, en: '' })).toBe('3 Dateien nach Yale')
  })

  it("a key this app doesn't know (a newer backend) says the backend's English", () => {
    expect(fromWire({ $t: 'backend.nothing.likeThis', en: 'Something new went wrong' })).toBe('Something new went wrong')
  })

  it('a key the language lacks falls back to the English file', () => {
    setLanguage('de', { backend: {} })
    expect(fromWire({ $t: 'backend.vpn.rejectedPassword', en: 'x' })).toBe(en.backend.vpn.rejectedPassword)
  })

  it('only objects shaped like a Text count', () => {
    expect(isWire({ $t: 'a', en: 'b' })).toBe(true)
    expect(isWire({ $t: 'a' })).toBe(false)
    expect(isWire('backend.vpn.plain')).toBe(false)
    expect(isWire(null)).toBe(false)
  })
})

describe('rpc', () => {
  it('turns every Text in a line into words, and reads other lines as they are', () => {
    expect(source).toMatch(/line\.includes\('"\$t"'\)\s*\?\s*JSON\.parse\(line, \(_k, v\) => \(isWire\(v\) \? fromWire\(v\) : v\)\)/)
  })
})

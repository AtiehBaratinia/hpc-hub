import { describe, expect, it } from 'vitest'

import { DUO_OPTIONS, duoFor, duoMethod, duoWaiting } from './duo'

// 2026-11-19: users without Duo Push (text messages, phone calls, passcodes) could not sign in
describe('the Duo method', () => {
  it('reads what is saved, old answers too', () => {
    expect(duoMethod(undefined)).toBe('push')
    expect(duoMethod('')).toBe('push')
    expect(duoMethod('push2')).toBe('push')
    expect(duoMethod('Phone')).toBe('phone')
    expect(duoMethod('sms')).toBe('sms')
    expect(duoMethod('passcode')).toBe('passcode')
    expect(duoMethod('123456')).toBe('passcode')
    expect(duoMethod('something odd')).toBe('push')
  })
  it('offers the four ways, push first', () => {
    expect(DUO_OPTIONS.map((o) => o.value)).toEqual(['push', 'phone', 'sms', 'passcode'])
  })
  it('the waiting window matches the way: a call says call, a push says push', () => {
    expect(duoWaiting('phone').title).toContain('call')
    expect(duoWaiting('push').text).toContain('Approve')
  })
})

// 2026-12-08: the waiting window didn't say whether the Duo was for the VPN or for SSH
describe('which sign-in the Duo is for', () => {
  it('says the VPN or SSH, for a push and for a call', () => {
    expect(duoFor('push', 'vpn')).toContain('VPN')
    expect(duoFor('push', 'ssh')).toContain('SSH')
    expect(duoFor('phone', 'vpn')).toMatch(/call.*VPN/)
    expect(duoFor('phone', 'ssh')).toMatch(/call.*SSH/)
    expect(duoFor('push', 'vpn')).toMatch(/push/)
  })
  it('the VPN and SSH lines never read the same', () => {
    expect(duoFor('push', 'vpn')).not.toBe(duoFor('push', 'ssh'))
    expect(duoFor('phone', 'vpn')).not.toBe(duoFor('phone', 'ssh'))
  })
  it('says nothing more when the backend did not say (an older one)', () => {
    expect(duoFor('push', undefined)).toBe('')
    expect(duoFor('push', '')).toBe('')
    expect(duoFor('push', 'other')).toBe('')
  })
  it('has no dashes', () => {
    for (const m of ['push', 'phone'] as const) for (const s of ['vpn', 'ssh']) expect(duoFor(m, s)).not.toMatch(/[—–]/)
  })
})

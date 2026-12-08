import { describe, expect, it } from 'vitest'

import { DUO_OPTIONS, duoMethod, duoSteps, duoWaiting } from './duo'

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

// 2026-12-08: the waiting window didn't say whether the Duo was for the VPN or for SSH; the owner picked the
// checklist (design D): the VPN, SSH, then the compute node, with the step Duo waits for marked
const wulver = { name: 'Wulver (NJIT)', short: 'Wulver', org: 'NJIT', vpn: { enabled: true },
  request_node_on_connect: true }
const shape = (rows: ReturnType<typeof duoSteps>) => rows.map((r) => `${r.key}:${r.status}`)

describe('the sign-in checklist while Duo waits', () => {
  it('the VPN push: VPN now, then SSH and the node next', () => {
    const rows = duoSteps(wulver, 'push', 'vpn')
    expect(shape(rows)).toEqual(['vpn:now', 'ssh:next', 'node:next'])
    expect(rows[0].sub).toBe('NJIT network')
    expect(rows[0].side).toBe('Approve the Duo push')
    expect(rows[1].side).toBe('Next')
  })
  it('the SSH push: the VPN is done, SSH now', () => {
    const rows = duoSteps(wulver, 'push', 'ssh')
    expect(shape(rows)).toEqual(['vpn:done', 'ssh:now', 'node:next'])
    expect(rows[0].side).toBe('Connected')
    expect(rows[1].sub).toBe('Wulver login')
    expect(rows[1].side).toBe('Approve the Duo push')
  })
  it('a phone call says call', () => {
    expect(duoSteps(wulver, 'phone', 'ssh')[1].side).toBe('Answer the Duo call')
  })
  it('no VPN on the cluster: no VPN row; no node asked for: no node row', () => {
    const delta = { name: 'NCSA Delta', short: 'Delta', vpn: { enabled: false } }
    expect(shape(duoSteps(delta, 'push', 'ssh'))).toEqual(['ssh:now'])
    expect(shape(duoSteps({ ...wulver, request_node_on_connect: false }, 'push', 'ssh'))).toEqual(['vpn:done', 'ssh:now'])
  })
  it('without the organization the VPN row still says what it is', () => {
    expect(duoSteps({ name: 'Test', vpn: { enabled: true } }, 'push', 'vpn')[0].sub).toBe('University network')
  })
  it('an older backend that does not say: no checklist, the window as it was', () => {
    expect(duoSteps(wulver, 'push', undefined)).toEqual([])
    expect(duoSteps(wulver, 'push', '')).toEqual([])
    expect(duoSteps(wulver, 'push', 'other')).toEqual([])
  })
  it('has no dashes', () => {
    for (const step of ['vpn', 'ssh']) {
      for (const r of duoSteps(wulver, 'phone', step)) expect(`${r.title} ${r.sub} ${r.side}`).not.toMatch(/[—–]/)
    }
  })
})

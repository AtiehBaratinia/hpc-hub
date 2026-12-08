import { describe, expect, it } from 'vitest'

import { en } from '../../i18n'
import { standing, whoOf } from './community'

const c = en.app.community
const me = { signed_in: true, masked: 'j***@example.edu' }

describe('standing', () => {
  it('says plainly that a waitlisted account earns points only after approval', () => {
    expect(standing({ ...me, state: 'verified' })).toBe(c.waiting)
  })
  it('names you when your reports count on the leaderboard', () => {
    expect(standing({ ...me, state: 'approved', name: 'jdoe', credit: true })).toBe(c.counting.replace('{name}', 'jdoe'))
  })
  it('asks for a username when approved without one, or off the leaderboard', () => {
    expect(standing({ ...me, state: 'approved', name: null, credit: null })).toBe(c.noName)
    expect(standing({ ...me, state: 'approved', name: 'jdoe', credit: false })).toBe(c.noName)
  })
  it('covers declined, a site that could not be asked, and signed out', () => {
    expect(standing({ ...me, state: 'declined' })).toBe(c.declined)
    expect(standing({ ...me, state: '' })).toBe(c.unknown)
    expect(standing({ signed_in: false })).toBe(c.notSignedInNote)
  })
})

describe('whoOf', () => {
  it('is the username, else the masked email', () => {
    expect(whoOf({ ...me, name: 'jdoe' })).toBe('jdoe')
    expect(whoOf(me)).toBe('j***@example.edu')
  })
})

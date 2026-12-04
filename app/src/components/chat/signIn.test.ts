import { describe, expect, it } from 'vitest'

import { goesToSignIn } from './signIn'

describe('goesToSignIn', () => {
  it('goes to the terminal once when the sign-in shows', () => {
    expect(goesToSignIn('a', null)).toBe(false)
    expect(goesToSignIn('a', false)).toBe(false)
    expect(goesToSignIn('a', true)).toBe(true)
    expect(goesToSignIn('a', true)).toBe(false)  // back in the chat while it is open: you stay
    expect(goesToSignIn('a', null)).toBe(false)  // not read yet after coming back: nothing changes
    expect(goesToSignIn('a', true)).toBe(false)
  })
  it('goes again for the next sign-in, and for each tab on its own', () => {
    expect(goesToSignIn('b', true)).toBe(true)
    expect(goesToSignIn('c', true)).toBe(true)
    expect(goesToSignIn('b', false)).toBe(false)
    expect(goesToSignIn('b', true)).toBe(true)
    expect(goesToSignIn('c', true)).toBe(false)
  })
})

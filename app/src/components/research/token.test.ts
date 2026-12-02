import { describe, expect, it } from 'vitest'

import { looksLikeToken, NEW_TOKEN_URL } from './words'

describe('the token sign-in', () => {
  it('takes a fine-grained or classic token, and nothing else', () => {
    expect(looksLikeToken('github_pat_11AAAAAAA0madeUp0000000000000000')).toBe(true)
    expect(looksLikeToken('  ghp_madeUp0000000000000000000000000000 \n')).toBe(true)
    expect(looksLikeToken('')).toBe(false)
    expect(looksLikeToken('my password')).toBe(false)
    expect(looksLikeToken('gho_fromAnotherApp000000000000000')).toBe(false)
    expect(looksLikeToken('github_pat_x; rm -rf ~')).toBe(false)
  })

  it('opens GitHub\'s page for a fine-grained token', () => {
    expect(NEW_TOKEN_URL).toBe('https://github.com/settings/personal-access-tokens/new')
  })
})

// GitHub sign-in's first question (owner, 2026-12-02: gh's own sign-in "make it first and say easier"), read from
// the source: these unit tests run without a page.
import { describe, expect, it } from 'vitest'

import { en } from '../../i18n'
import dialogs from './dialogs.tsx?raw'

describe('GitHub sign-in choice', () => {
  const body = dialogs.slice(dialogs.indexOf('export function GhSignInDialog'))

  it("lists gh's own sign-in first, picked, and tagged Easier", () => {
    expect(body.indexOf("ghSignIn.codeTitle")).toBeLessThan(body.indexOf("ghSignIn.tokenTitle"))
    expect(body).toMatch(/useState<'token' \| 'code'>\('code'\)/)
    expect(body).toMatch(/codeText'\)} tag={t\('terminals\.research\.ghSignIn\.easier'\)}/)
    expect(en.terminals.research.ghSignIn.easier).toBe('Easier')
  })

  it('keeps the token for those who want gh to get less', () => {
    expect(body).toMatch(/onPick={\(\) => setHow\('token'\)}/)
  })
})

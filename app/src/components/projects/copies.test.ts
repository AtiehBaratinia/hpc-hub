import { afterEach, describe, expect, it, vi } from 'vitest'

import phoneLimits from '../../../../mobile/src/parts/usage/LimitsList.tsx?raw'
import { en, setLanguage } from '../../i18n'
import { expectCopies, getCopies, setCopies } from './copies'

vi.mock('../../rpc', () => ({ on: vi.fn() }))

afterEach(() => { setLanguage('en', en); setCopies([]) })

describe('a copy shown before its first event', () => {
  it('says Starting, as the backend will', () => {
    expectCopies(['project-1'], 'thesis')
    expect(getCopies()[0].status).toBe('Starting')
  })
  it('says it in the app language', () => {
    setLanguage('xx', { backend: { projects: { starting: 'Beginnt' } } })
    expectCopies(['project-2'], 'thesis')
    expect(getCopies()[0].status).toBe('Beginnt')
  })
})

describe('the phone cost line', () => {
  it('compares the kind of cost and the factor, not their English words', () => {
    expect(phoneLimits).not.toMatch(/=== 'Free'|=== 'Not listed'/)
    expect(phoneLimits).toContain("cost.kind === 'free'")
  })
})

import { describe, expect, it } from 'vitest'

import { GET_LATEST, pausedSteps } from './steps'

describe('paused push steps', () => {
  it('know Get the latest by its key, in any language', () => {
    const steps = [
      { label: 'Mets tes 2 changements de côté', key: 'backend.latex.sync.putAside', seconds: 0.4, done: true },
      { label: 'Récupère les dernières versions', key: GET_LATEST, seconds: 1.2, done: false },
    ]
    expect(pausedSteps(steps, 'Got 1 commit from jdoe').map((s) => [s.label, s.done])).toEqual([
      ['Mets tes 2 changements de côté', true], ['Got 1 commit from jdoe', true]])
  })
  it('leave the label when nothing came in, or the step has no key', () => {
    expect(pausedSteps([{ label: 'Get the latest from origin', seconds: 1, done: false }], 'Got 1 commit')[0].label)
      .toBe('Get the latest from origin')
    expect(pausedSteps([{ label: 'x', key: GET_LATEST, seconds: 1, done: false }], '')[0].label).toBe('x')
  })
})

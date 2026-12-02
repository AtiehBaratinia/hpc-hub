import { afterEach, describe, expect, it } from 'vitest'

import { en, setLanguage } from '../../i18n'
import { inScratch } from '../backup/plan'
import { startFolder } from '../projects/copyInto'
import { purgeDays } from '../usage/summary'
import { placeKind, placeLabel, rowKind, rowLabel } from './placeWords'

// Home, Project and Scratch are compared by their kind (the backend sends it next to the English label) and shown in
// the app's language. A place the cluster names itself keeps its name.
afterEach(() => setLanguage('en', en))

const XX = { app: { places: { home: 'Zuhause', project: 'Projekt', scratch: 'Kratz', projectOf: 'Projekt {group}' } } }

describe('a storage place', () => {
  it('reads in English as before', () => {
    expect(placeLabel({ label: 'Home', kind: 'home' })).toBe('Home')
    expect(placeLabel({ label: 'Project (abc123)', kind: 'project', group: 'abc123' })).toBe('Project (abc123)')
    expect(placeLabel({ label: 'Scratch', kind: 'scratch', group: '' })).toBe('Scratch')
    expect(placeLabel({ label: 'project/mygroup', kind: '' })).toBe('project/mygroup')
  })
  it('is shown in another language and still compared by its kind', () => {
    setLanguage('xx', XX)
    expect(placeLabel({ label: 'Home', kind: 'home' })).toBe('Zuhause')
    expect(placeLabel({ label: 'Project (abc123)', kind: 'project', group: 'abc123' })).toBe('Projekt abc123')
    expect(placeLabel({ label: 'Scratch', kind: 'scratch' })).toBe('Kratz')
    const spots = [{ label: 'Home', path: '~', kind: 'home' as const }, { label: 'Scratch', path: '/scratch/jdoe',
      kind: 'scratch' as const }, { label: 'Project', path: '/project/mygroup/jdoe', kind: 'project' as const }]
    expect(inScratch('/scratch/jdoe/run1', spots)).toBe(true)
    const info = { name: 'thesis', copy_to: '', copy_into: '', targets: [] }
    const p = { group: '' } as Parameters<typeof startFolder>[0]
    expect(startFolder(p, info, { id: 'wulver', name: 'Wulver', connected: true, globus_missing: '' }, spots))
      .toBe('/project/mygroup/jdoe')
  })
  it('an older backend sends only the English label: its kind is read off it', () => {
    expect(placeKind({ label: 'Home' })).toBe('home')
    expect(placeKind({ label: 'Project (mygroup)' })).toBe('project')
    expect(placeKind({ label: 'Scratch' })).toBe('scratch')
    expect(placeKind({ label: 'project_pi' })).toBe('')
    setLanguage('xx', XX)
    expect(placeLabel({ label: 'Project (mygroup)' })).toBe('Projekt mygroup')
  })
})

describe('a storage row', () => {
  it('Home is shown in the app language, the quota tool names as they are', () => {
    setLanguage('xx', XX)
    expect(rowLabel({ label: 'Home', kind: 'home' })).toBe('Zuhause')
    expect(rowLabel({ label: 'mygroup project', kind: 'project' })).toBe('mygroup project')
  })
  it('scratch is found by kind, or by label from an older backend', () => {
    expect(rowKind({ label: 'mygroup scratch', kind: 'scratch' })).toBe('scratch')
    expect(rowKind({ label: 'mygroup scratch' })).toBe('scratch')
    expect(purgeDays({ label: 'x', kind: 'scratch', used: 1, quota: 0, mine: null, people: {} })).toBe(-1)
    expect(purgeDays({ label: 'Home', kind: 'home', used: 1, quota: 0, mine: null, people: {} })).toBe(0)
  })
})

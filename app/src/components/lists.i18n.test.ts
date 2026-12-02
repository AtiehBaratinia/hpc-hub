import { afterEach, describe, expect, it } from 'vitest'

import phonePermissions from '../../../mobile/src/parts/agents/Permissions.tsx?raw'
import phoneSchedule from '../../../mobile/src/parts/agents/ScheduleDialog.tsx?raw'
import { en, fromWire, locale, monthDay, setLanguage } from '../i18n'
import { shortDate } from './globus/format'
import commands from './permissions/Commands.tsx?raw'
import scheduleDialog from './schedules/ScheduleDialog.tsx?raw'
import { status } from './schedules/format'

// Lists of names the backend sends (permission groups, schedule presets and days, agent options) come as words in the
// app's language with an id next to them; the app compares the id. Dates are written with Intl in the language.
afterEach(() => setLanguage('en', en))

describe('dates', () => {
  it('read in English as before', () => {
    expect(locale()).toBe('en-US')
    expect(monthDay(new Date(2026, 9, 21))).toBe('Oct 21')
    expect(shortDate('2026-10-21 14:02:11', new Date(2026, 10, 6))).toBe('Oct 21 14:02')
  })
  it('are written for another language', () => {
    setLanguage('de', {})
    expect(locale()).toBe('de')
    expect(monthDay(new Date(2026, 9, 21))).toBe(new Intl.DateTimeFormat('de', { month: 'short', day: 'numeric' })
      .format(new Date(2026, 9, 21)))
    expect(monthDay(new Date(2026, 9, 21))).not.toContain('Oct')
    expect(status({ enabled: true, state: 'PENDING', start: '2026-10-20T02:00:00' } as Parameters<typeof status>[0])
      .note).not.toContain('Oct')
  })
  it('a month from the backend comes by key', () => {
    setLanguage('xx', { backend: { dates: { month: { oct: 'Okt' } } } })
    expect(fromWire({ $t: 'backend.dates.dayTime', en: 'Oct 24, 09:31',
      v: { month: { $t: 'backend.dates.month.oct', en: 'Oct' }, day: 24, clock: '09:31' } })).toBe('Okt 24, 09:31')
  })
})

describe('the backend lists', () => {
  it('a permission group title comes translated; your own group is found by its id, not its words', () => {
    setLanguage('xx', { backend: { agents: { permissions: { group: { jobs: { title: 'Aufträge' } } } } } })
    expect(fromWire({ $t: 'backend.agents.permissions.group.jobs.title', en: 'Jobs' })).toBe('Aufträge')
    for (const src of [commands, phonePermissions]) {
      expect(src).not.toMatch(/\.title === (own|OWN)/)
      expect(src).toMatch(/id: (OWN|'own')/)
    }
  })
  it('schedule days are shown as the backend words them, not cut to three letters', () => {
    for (const src of [scheduleDialog, phoneSchedule]) {
      expect(src).toContain('o.days.map((d, i) => [String(i + 1), d] as const)')
      expect(src).not.toContain('d.slice(0, 3)')
    }
  })
})

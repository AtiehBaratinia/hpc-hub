import { locale, t, tn } from '../../i18n'
import type { Allocation } from '../../types/usage'
import { n } from './format'

/** '2027-03-13' -> 'Mar 13' (with the year: 'Mar 13, 2027'). */
export function day(iso: string, year = false): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(locale(),
    { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) })
}

/** The big number and what it is. */
export function headline(a: Allocation): [string, string] {
  if (a.quota > 0) return [n(Math.max(0, a.quota - a.used)), t('clusters.usage.pace.susLeft')]
  const fiscal = /^FY/i.test(a.period)
  if (a.rate > 0) {
    return [t('clusters.usage.pace.money', { amount: n(a.used * a.rate, 2) }), fiscal ? t('clusters.usage.pace.fiscalYear')
      : a.period ? t('clusters.usage.pace.inPeriod', { period: a.period }) : t('clusters.usage.pace.soFar')]
  }
  return [n(a.used), fiscal ? t('clusters.usage.pace.usedFiscalYear')
    : a.period ? t('clusters.usage.pace.usedInPeriod', { period: a.period }) : t('clusters.usage.pace.usedSoFar')]
}

/** One line about the pace. bold: when time is short, the part to show in bold (the clusters.usage.pace.shortTime
 * text's {bold}); text is then the whole line, plain. */
export function paceLine(a: Allocation): { bold?: string; text: string } {
  if (a.quota > 0) {
    const used = { used: n(a.used), quota: n(a.quota) }
    if (a.used >= a.quota) return { text: t('clusters.usage.pace.usedUp', used) }
    if (a.per_day == null) return { text: t('clusters.usage.pace.paceUnknown', used) }
    if (!a.per_day || a.days_left == null) return { text: t('clusters.usage.pace.nothingBilled', used) }
    if (a.end && a.runs_out > a.end) return { text: t('clusters.usage.pace.pastEnd', used) }
    if (a.days_left < 45) {
      const bold = a.days_left < 1 ? t('clusters.usage.pace.lessThanADay')
        : tn('clusters.usage.pace.daysLeft', Math.round(a.days_left))
      return { bold, text: t('clusters.usage.pace.shortTime', { bold }) }
    }
    if (a.days_left > 365) return { text: t('clusters.usage.pace.plenty', used) }
    return { text: t('clusters.usage.pace.runsOut', { ...used, date: day(a.runs_out) }) }
  }
  const perDay = a.per_day
  const lately = perDay != null
  const vars = { used: n(a.used), period: a.period, rate: a.rate, cost: perDay != null ? n(perDay * 30 * a.rate) : '',
    week: perDay != null ? n(perDay * 7) : '' }
  if (a.rate > 0) {
    return { text: a.period ? t(lately ? 'clusters.usage.pace.billedInMonthly' : 'clusters.usage.pace.billedIn', vars)
      : t(lately ? 'clusters.usage.pace.billedMonthly' : 'clusters.usage.pace.billed', vars) }
  }
  return { text: a.period ? t(lately ? 'clusters.usage.pace.noLimitInWeekly' : 'clusters.usage.pace.noLimitIn', vars)
    : t(lately ? 'clusters.usage.pace.noLimitWeekly' : 'clusters.usage.pace.noLimit', vars) }
}

/** The red tag, '' for none. */
export const tag = (a: Allocation) => (!a.near ? ''
  : a.quota > 0 && a.used >= a.quota ? t('clusters.usage.pace.usedUpTag') : t('clusters.usage.pace.nearTag'))

/** Least time left first: used up, then by days left; unknown pace, idle and no limit last. */
export function timeLeft(a: Allocation): number {
  if (a.quota <= 0) return 1e9
  if (a.used >= a.quota) return -1
  return a.days_left ?? (a.per_day === 0 ? 1e8 : 1e7)
}

/** You, who used most of the last 12 weeks when it is someone else and most of it, and when the period ends. */
export function footer(a: Allocation, me: string): string {
  const parts = [a.quota <= 0 && a.rate > 0
    ? t('clusters.usage.pace.youUsedCost', { mine: n(a.mine), cost: n(a.mine * a.rate) })
    : t('clusters.usage.pace.youUsed', { mine: n(a.mine) })]
  const people = Object.entries(a.people)
  const total = people.reduce((s, [, v]) => s + v, 0)
  const [top, sus] = people.reduce((b, p) => (p[1] > b[1] ? p : b), ['', 0])
  if (top && top !== me && total > 0 && sus / total >= 0.5) {
    parts.push(t('clusters.usage.pace.someoneUsed', { user: top, pct: Math.round((100 * sus) / total) }))
  }
  if (a.end) parts.push(t('clusters.usage.pace.ends', { date: day(a.end, true) }))
  return parts.join(' · ')
}

/** The 12 weeks' last days, oldest first: week i ends (11 - i) weeks before today. */
export function weekEnds(count = 12, today = new Date()): Date[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    d.setDate(d.getDate() - (count - 1 - i) * 7)
    return d
  })
}

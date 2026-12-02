import { locale, t as tr } from '../../i18n'
import type { Project } from '../../types/projects'
import { shortName } from '../clusters/loginCopy'

export type SortKey = 'name' | 'cluster' | 'opened'
export type Sort = { key: SortKey; desc: boolean }

export const clusterOf = (p: Project) => p.cluster_name ? shortName({ name: p.cluster_name }) : p.cluster

export function sortProjects(list: Project[], { key, desc }: Sort) {
  const by = (p: Project) => key === 'opened' ? p.opened : (key === 'name' ? p.name : clusterOf(p)).toLowerCase()
  return [...list].sort((a, b) => {
    const x = by(a), y = by(b)
    const n = x < y ? -1 : x > y ? 1 : b.opened - a.opened
    return desc ? -n : n
  })
}

/** 10 min ago, 2 h ago, Yesterday, Oct 30, Oct 30 2025. Nothing when never opened. */
export function openedText(ts: number) {
  if (!ts) return ''
  const t = new Date(ts * 1000), now = new Date()
  const min = (now.getTime() - t.getTime()) / 60000
  if (min < 1) return tr('app.projects.opened.now')
  if (min < 60) return tr('app.projects.opened.minAgo', { n: Math.floor(min) })
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((day(now) - day(t)) / 86400000)
  if (days === 0) return tr('app.projects.opened.hAgo', { n: Math.floor(min / 60) })
  if (days === 1) return tr('app.projects.opened.yesterday')
  const date = t.toLocaleDateString(locale(), { month: 'short', day: 'numeric' })
  return t.getFullYear() === now.getFullYear() ? date : tr('app.projects.opened.dateYear', { date, year: t.getFullYear() })
}

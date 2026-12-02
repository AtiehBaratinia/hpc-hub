import { t, tn } from '../../i18n'
import { sessionKind, type TmuxSession } from '../../types/terminals'
import type { Tab } from './tabs'
import type { KeptTab } from './workspace/types'

/** How long ago: "5 min", "3 h", "2 days"; '' when not known. */
export function ago(ts: number, now = Date.now() / 1000): string {
  if (!ts) return ''
  const m = Math.floor(Math.max(0, now - ts) / 60)
  return m < 60 ? t('terminals.time.minutes', { minutes: m }) : m < 48 * 60 ? t('terminals.time.hours', { hours: Math.floor(m / 60) })
    : tn('terminals.time.days', Math.floor(m / 1440))
}

/** The folder a session works in, with your home as ~ ("~/thesis"); a long one keeps its last folders. */
export function folderText(path: string, homes: string[] = [], max = 28): string {
  if (!path) return ''
  const home = homes.find((h) => h && (path === h || path.startsWith(`${h}/`)))
  const short = home ? `~${path.slice(home.length)}` : path
  if (short.length <= max) return short
  const parts = short.split('/')
  for (let n = parts.length - 1; n > 1; n--) {
    const tail = `…/${parts.slice(-n).join('/')}`
    if (tail.length <= max) return tail
  }
  return `…/${parts[parts.length - 1]}`
}

/** The cluster's sessions, with ones just opened here in front until tmux lists them. */
export function withOpened(sessions: TmuxSession[], tabs: Tab[], cluster: string): TmuxSession[] {
  const items = [...sessions]
  for (const t of tabs) {
    if (t.cluster === cluster && t.session && !items.some((s) => s.name === t.session)) {
      items.unshift({ name: t.session, kind: t.kind, created: 0, attached: 1, label: t.title, color: t.color,
        command: '', windows: 1, path: '', remote: '', node: t.node, title: t.title,
        agent: /^hpchub-([a-z]+)-/.exec(t.session)?.[1] ?? 'term', job: '' })
    }
  }
  return items
}

/** Tabs the cluster keeps whose session died (its node gone) or ended, after the rest: the list shows them too, so
 *  they can come back (workspace/). */
export function withKept(sessions: TmuxSession[], kept: KeptTab[]): TmuxSession[] {
  // a tab just opened here has no folder yet: the kept one's
  const items = sessions.map((s) => {
    const k = s.path ? undefined : kept.find((x) => x.session === s.name)
    return k?.folder ? { ...s, path: k.folder } : s
  })
  for (const k of kept) {
    if (k.state === 'live' || items.some((s) => s.name === k.session)) continue
    const agent = /^hpchub-([a-z]+)-/.exec(k.session)?.[1] ?? ''
    items.push({ name: k.session, kind: k.kind, created: 0, attached: 0, label: k.title, color: k.color, command: '',
      windows: 1, path: k.folder, remote: '', node: k.node, title: k.title, agent, job: k.job })
  }
  return items
}

/** A session row's title and its grey line: what runs, where, since when and whether it is open. */
export function sessionLines(s: TmuxSession, open: boolean, nodes: Record<string, string> | null, now?: number) {
  let state = open ? t('terminals.session.open') : s.attached ? t('terminals.session.openElsewhere') : t('terminals.session.running')
  let node = s.node
  if (!node && s.job && nodes) {
    const at = nodes[s.job]
    node = at ?? t('terminals.session.nodeReleased')
    if (at == null && !open && !s.attached) state = ''
  }
  const what = sessionKind(s)
  const title = s.title.startsWith(`${what} · `) ? s.title.slice(what.length + 3) : s.title
  const bits = [title.startsWith(what) ? '' : what, node, ago(s.created, now), state].filter(Boolean)
  return { title, sub: bits.join(' · ') }
}

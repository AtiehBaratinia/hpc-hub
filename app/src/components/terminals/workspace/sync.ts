// The tabs open here go to the cluster's workspace.json as they change: opened, renamed, closed (closing takes a tab
// off every computer). Only what this computer opened or had open is said: a tab another computer keeps is never
// taken off from here. Nothing is said for a cluster before its kept tabs were read once.
import { call } from '../../../rpc'
import { noted } from '../../report/recent'
import type { Tab } from '../tabs'
import { getState, subscribe as watchTabs } from '../tabStore'
import { computerId } from './computer'
import { putSpace } from './store'
import type { Workspace } from './types'

type Kept = Map<string, string>  // session -> what was said about it (title, color, node)
const said = new Map<string, Kept>()  // per cluster
const replaced = new Map<string, string>()  // "<cluster>/<new session>" -> the session it took the place of

export type Change = { add: Record<string, string>[]; remove: string[] }

const sign = (t: Pick<Tab, 'title' | 'color' | 'node'>) => `${t.title}\u0000${t.color}\u0000${t.node}`

/** What changed per cluster since it was last said. ready: the clusters whose kept tabs were read. */
export function plan(tabs: Pick<Tab, 'cluster' | 'session' | 'kind' | 'title' | 'color' | 'node'>[],
  before: Map<string, Kept>, ready: Set<string>, swaps: Map<string, string> = new Map()): Record<string, Change> {
  const out: Record<string, Change> = {}
  for (const cluster of ready) {
    const now = tabs.filter((t) => t.cluster === cluster && t.session)
    const had = before.get(cluster) ?? new Map<string, string>()
    const add = now.filter((t) => had.get(t.session) !== sign(t)).map((t) => {
      const old = swaps.get(`${cluster}/${t.session}`)
      return { session: t.session, kind: t.kind, title: t.title, color: t.color, node: t.node,
        ...(old ? { replaces: old } : {}) }
    })
    const remove = [...had.keys()].filter((s) => !now.some((t) => t.session === s))
    if (add.length || remove.length) out[cluster] = { add, remove }
  }
  return out
}

/** After the first read: the tabs open here now are the ones said (so they're not sent again as new). */
export function markRead(cluster: string, w: Workspace) {
  const kept = new Map<string, string>()
  for (const t of getState().tabs) {
    const k = w.tabs.find((x) => x.session === t.session)
    if (t.cluster === cluster && k) kept.set(t.session, sign({ title: k.title, color: k.color, node: k.node }))
  }
  said.set(cluster, kept)
  schedule()
}

/** A session that came back as a new one: it takes the old one's place in the file. */
export function noteReplaced(cluster: string, session: string, old: string) {
  replaced.set(`${cluster}/${session}`, old)
}

let timer: ReturnType<typeof setTimeout> | undefined
const SETTLE_MS = 1200

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(() => void flush(), SETTLE_MS)
}

async function flush() {
  const tabs = getState().tabs
  const changes = plan(tabs, said, new Set(said.keys()), replaced)
  for (const [cluster, c] of Object.entries(changes)) {
    try {
      const w = await call<Workspace>('workspace.change', { cluster, add: c.add, remove: c.remove, by: computerId() })
      const kept = said.get(cluster) ?? new Map<string, string>()
      for (const a of c.add) {
        kept.set(a.session, sign({ title: a.title, color: a.color, node: a.node }))
        replaced.delete(`${cluster}/${a.session}`)
      }
      for (const r of c.remove) kept.delete(r)
      said.set(cluster, kept)
      putSpace(cluster, w)
    } catch (e) {
      // the cluster is away: said again with the next change, or once it reads again
      noted('Could not save the workspace change')(e)
    }
  }
}

let started = false

/** Say each change of the tabs, a moment after it (a burst of changes is one save). */
export function startSync() {
  if (started) return
  started = true
  watchTabs(schedule)
}

/** For tests. */
export const saidFor = (cluster: string) => said.get(cluster)

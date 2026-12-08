// Keeps each connected cluster's kept tabs up to date: read once it connects (then, on the computer, the tabs kept
// there open here too), again when its node or job changes (a job that ended turns its sessions "Node gone"), when a
// tab's connection ends, and every few minutes while tabs are kept.
import type { Session } from '../../../types/clusters'
import { clusterSnapshot, load, watchClusters } from '../../clusters/store'
import { noted } from '../../report/recent'
import { getState, subscribe as watchTabs } from '../tabStore'
import { computerId } from './computer'
import { sayElsewhereOnce } from './elsewhere'
import { openAll } from './open'
import { startRuns } from './run'
import { getStore, readSpace, setStore } from './store'
import { markRead, startSync } from './sync'

const LOOK_MS = 3 * 60 * 1000
const SETTLE_MS = 2500

const read = new Set<string>()  // clusters read since they connected
const reading = new Set<string>()
const seen = new Map<string, string>()  // cluster -> "node/job" last seen
const soon = new Map<string, ReturnType<typeof setTimeout>>()
let openTabs = true

async function first(cluster: string) {
  if (reading.has(cluster)) return
  reading.add(cluster)
  try {
    const w = await readSpace(cluster)
    read.add(cluster)
    if (openTabs) {
      const opened = openAll(cluster, w.tabs, w.jobs)
      if (opened && w.by && w.by !== computerId() && sayElsewhereOnce()) {
        setStore({ elsewhere: { ...getStore().elsewhere, [cluster]: true } })
      }
    }
    markRead(cluster, w)
  } catch (e) {
    // not now: the next change of the cluster tries again
    noted('Could not open the workspace')(e)
  } finally {
    reading.delete(cluster)
  }
}

/** Read the cluster's kept tabs again in a moment (several reasons at once are one read). */
export function lookSoon(cluster: string, ms = SETTLE_MS) {
  if (!read.has(cluster)) return
  clearTimeout(soon.get(cluster))
  soon.set(cluster, setTimeout(() => {
    soon.delete(cluster)
    if (reading.has(cluster)) return
    reading.add(cluster)
    readSpace(cluster).catch(noted('Could not read the workspace')).finally(() => reading.delete(cluster))
  }, ms))
}

function onClusters(sessions: Record<string, Session>) {
  for (const [id, s] of Object.entries(sessions)) {
    if (!s.connected) {
      seen.delete(id)
      continue
    }
    if (!read.has(id)) void first(id)
    else if (!seen.has(id)) lookSoon(id)  // connected again
    const where = `${s.node ?? ''}/${s.job ?? ''}`
    if (seen.has(id) && seen.get(id) !== where) lookSoon(id)
    seen.set(id, where)
  }
}

const ended = new Set<string>()  // tab keys whose connection ended, already looked into

function onTabs() {
  for (const tab of getState().tabs) {
    if (!tab.session || !tab.cluster) continue
    if (tab.ended && !ended.has(tab.key)) {
      ended.add(tab.key)
      const kept = getStore().spaces[tab.cluster]?.tabs.find((x) => x.session === tab.session)
      if (kept?.state === 'live') lookSoon(tab.cluster)  // gone with its node, or ended by itself?
    } else if (!tab.ended) ended.delete(tab.key)
  }
}

let started = false

/** Start watching. openTabs: open the kept tabs here when a cluster connects (the computer; the phone lists them). */
export function startWorkspace(options: { openTabs: boolean }) {
  if (started) return
  started = true
  openTabs = options.openTabs
  load()
  startSync()
  startRuns()
  watchClusters((snap) => onClusters(snap.sessions))
  onClusters(clusterSnapshot().sessions)
  watchTabs(onTabs)
  setInterval(() => {
    if (document.visibilityState !== 'visible') return
    for (const id of read) if (getStore().spaces[id]?.tabs.length && seen.has(id)) lookSoon(id, 0)
  }, LOOK_MS)
}

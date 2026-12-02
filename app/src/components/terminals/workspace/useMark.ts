import { useClusters } from '../../clusters/store'
import type { Tab } from '../tabs'
import { runMark, tabMark, type Mark } from './marks'
import { keptTab, useStore } from './store'
import type { DeadJob, KeptTab, Workspace } from './types'

export type TabFacts = {
  mark: Mark
  kept?: KeptTab
  job: DeadJob  // the job it ran in, as sacct told it once it ended
  space?: Workspace
  node: string  // the node the cluster has now ('' none)
}

/** What a tab's marks, card and bar need. */
export function useTabFacts(tab: Tab): TabFacts {
  const { spaces, runs } = useStore()
  const { sessions } = useClusters()
  const kept = keptTab(spaces, tab.cluster, tab.session)
  const space = spaces[tab.cluster]
  const s = sessions[tab.cluster]
  return {
    mark: tab.session && tab.cluster ? tabMark(tab, kept, runMark(runs[tab.cluster], tab.session)) : '',
    kept, space, job: (kept && space?.jobs[kept.job]) || {}, node: s?.connected ? s.node ?? '' : '',
  }
}

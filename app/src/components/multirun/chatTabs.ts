// The backend reads a cluster's hpchub mailbox every 3 s while a Claude or ChatGPT chat is open on it, else every
// 30 s (hpc_hub/multirun/mailbox.py): the open chat tabs tell it which clusters (terminals/tabs.ts).
import { chatAgent } from '../terminals/continueChat'

type ChatTab = { cluster: string; session: string; ended: boolean }

/** The clusters with a Claude or ChatGPT chat still running in a tab, each once, sorted. */
export function chatClusters(tabs: ChatTab[]): string[] {
  return [...new Set(tabs.filter((x) => !x.ended && chatAgent(x.session)).map((x) => x.cluster))].sort()
}

/** Called on every tab change; sends the clusters only when they changed. */
export function chatTeller(send: (clusters: string[]) => void) {
  let told = ''
  return (tabs: ChatTab[]) => {
    const now = chatClusters(tabs)
    if (now.join(' ') === told) return
    told = now.join(' ')
    send(now)
  }
}

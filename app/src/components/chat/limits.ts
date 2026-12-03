// The chat header's Limits button (owner, 2026-12-03: "maybe just a tab that sends us to that page, not opening a
// window"): Usage, on its Limits tab, for the chat's cluster. It changes page the way the sidebar does.
import type { Go } from '../../nav'

export function openLimits(go: Go, cluster: string) {
  go('usage', cluster ? { cluster, tab: 'limits' } : { tab: 'limits' })
}

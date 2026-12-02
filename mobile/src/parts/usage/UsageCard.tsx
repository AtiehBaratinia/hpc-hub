// The Usage tabs on a phone are a column of cards, as the Overview's: one per queue, priority or folder.
import type { ReactNode } from 'react'

export function UsageCard({ children }: { children: ReactNode }) {
  return <section className="overflow-hidden rounded-xl border border-line bg-card">{children}</section>
}

/** A line of grey text over the cards. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="px-1 text-sm text-dim">{children}</p>
}

// The chat's name at the top of a Claude or ChatGPT tab, with its node and folder. Switching chats is the tab bar's job.
import type { Tab } from '../terminals/tabs'

export function ChatTitle({ tab, cwd, name = 'Claude' }: { tab: Tab; cwd: string; name?: string }) {
  return (
    <div className="flex h-8 min-w-0 items-center gap-2 px-2">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: tab.color || 'var(--color-orange)' }} />
      <b className="truncate font-semibold">{tab.title.startsWith(`${name} · `) ? tab.title.slice(name.length + 3) : tab.title}</b>
      <span className="truncate text-sm text-dim">{[tab.node, cwd].filter(Boolean).join(' · ')}</span>
    </div>
  )
}

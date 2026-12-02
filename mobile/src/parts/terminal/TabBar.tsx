// The open chats along the top, as the desktop's tabs. ⋮ has the way back to the list of chats, and Rename and Stop.
// Closing a tab only hides it: the agent keeps running.
import { List as ListIcon, MoreVertical, X } from 'lucide-react'

import { SessionIcon } from '@shared/components/terminals/SessionIcon'
import { select } from '@shared/components/terminals/tabStore'
import { close, type Tab } from '@shared/components/terminals/tabs'
import { Menu, useToast, type MenuItem } from '../../ui'
import { useSessionMenu } from './sessionMenu'

export function TabBar({ tabs, current, onChanged }: { tabs: Tab[]; current: string | null; onChanged: () => void }) {
  const toast = useToast()
  const tab = tabs.find((t) => t.key === current)
  // closing a session's tab only hides it: say so, so nobody thinks the work was stopped
  const shut = (t: Tab) => {
    close(t.key)
    if (t.session && !t.ended) toast(`${t.title} is still running. Reopen it from Sessions.`)
  }
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line pr-1">
      <div className="flex h-full min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((t) => (
          <div key={t.key} onClick={() => select(t.key)} className={`flex h-full max-w-[180px] min-w-[120px] shrink-0
            items-center gap-2 border-b-2 pl-3 ${t.key === current ? 'border-accent font-semibold'
            : 'border-transparent text-dim active:bg-pressed'}`}>
            <SessionIcon session={t.session} />
            <span className={`min-w-0 flex-1 truncate ${t.ended ? 'text-dim' : ''}`}>{t.title}</span>
            <button aria-label={`Close ${t.title}`} onClick={(e) => { e.stopPropagation(); shut(t) }}
              className="grid h-full w-10 shrink-0 place-items-center text-dim active:bg-pressed"><X size={16} /></button>
          </div>
        ))}
      </div>
      {tab && <TabMenu key={tab.key} tab={tab} onChanged={onChanged} />}
    </div>
  )
}

function TabMenu({ tab, onChanged }: { tab: Tab; onChanged: () => void }) {
  const { items, dialog } = useSessionMenu({ cluster: tab.cluster, name: tab.session, kind: tab.kind, node: tab.node,
    title: tab.title }, onChanged)
  const groups: MenuItem[][] = [
    [{ label: 'All chats', icon: ListIcon, onClick: () => select(null) }],
    ...(tab.session ? [items] : []),
  ]
  return (
    <>
      <Menu label="More" groups={groups} trigger={<MoreVertical size={18} />}
        className="grid size-10 shrink-0 place-items-center rounded-md text-dim active:bg-pressed" />
      {dialog}
    </>
  )
}

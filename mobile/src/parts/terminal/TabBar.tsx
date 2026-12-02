// The open chats along the top, as the desktop's tabs. ⋮ has the way back to the list of chats, and Rename and Stop.
// Closing a tab only hides it: the agent keeps running.
import { List as ListIcon, MoreVertical, X } from 'lucide-react'

import { select } from '@shared/components/terminals/tabStore'
import { close, type Tab } from '@shared/components/terminals/tabs'
import { LiveIcon } from '@shared/components/terminals/workspace/LiveIcon'
import { isDead } from '@shared/components/terminals/workspace/marks'
import { StateMark } from '@shared/components/terminals/workspace/StateMark'
import { useTabFacts } from '@shared/components/terminals/workspace/useMark'
import { t } from '@shared/i18n'
import { Menu, useToast, type MenuItem } from '../../ui'
import { useSessionMenu } from './sessionMenu'

export function TabBar({ tabs, current, onChanged }: { tabs: Tab[]; current: string | null; onChanged: () => void }) {
  const toast = useToast()
  const tab = tabs.find((x) => x.key === current)
  // closing a session's tab only hides it: say so, so nobody thinks the work was stopped
  const shut = (x: Tab) => {
    close(x.key)
    if (x.session && !x.ended) toast(t('phone.sessions.tabs.stillRunning', { title: x.title }))
  }
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line pr-1">
      <div className="flex h-full min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((x) => (
          <div key={x.key} onClick={() => select(x.key)} className={`flex h-full max-w-[180px] min-w-[120px] shrink-0
            items-center gap-2 border-b-2 pl-3 ${x.key === current ? 'border-accent font-semibold'
            : 'border-transparent text-dim active:bg-pressed'}`}>
            <TabLabel tab={x} />
            <button aria-label={t('phone.sessions.tabs.close', { title: x.title })}
              onClick={(e) => { e.stopPropagation(); shut(x) }}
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
    [{ label: t('phone.sessions.tabs.allChats'), icon: ListIcon, onClick: () => select(null) }],
    ...(tab.session ? [items] : []),
  ]
  return (
    <>
      <Menu label={t('phone.sessions.menu.more')} groups={groups} trigger={<MoreVertical size={18} />}
        className="grid size-10 shrink-0 place-items-center rounded-md text-dim active:bg-pressed" />
      {dialog}
    </>
  )
}

/** The chat's logo with its live dot, its name, and how it stands under it (Node gone, Ended, Starting). */
function TabLabel({ tab }: { tab: Tab }) {
  const { mark } = useTabFacts(tab)
  return (
    <>
      <LiveIcon mark={mark} session={tab.session} />
      <span className="flex min-w-0 flex-1 flex-col leading-4">
        <span className={`truncate ${isDead(mark) ? 'text-faint' : tab.ended ? 'text-dim' : ''}`}>{tab.title}</span>
        <StateMark mark={mark} small />
      </span>
    </>
  )
}

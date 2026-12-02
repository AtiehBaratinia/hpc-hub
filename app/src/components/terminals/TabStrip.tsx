import { X } from 'lucide-react'

import { t } from '../../i18n'
import { useToast } from '../useToast'
import { SessionIcon } from './SessionIcon'
import { SessionMenu } from './SessionMenu'
import { close, type Tab } from './tabs'
import { select } from './tabStore'

export function TabStrip({ tabs, current, onChanged }:
  { tabs: Tab[]; current: string | null; onChanged: () => void }) {
  const toast = useToast()
  const tab = tabs.find((x) => x.key === current)
  // closing a session's tab only hides it: say so, so nobody thinks the work was stopped
  const shut = (x: Tab) => {
    close(x.key)
    if (x.session && !x.ended) toast(t('terminals.tabs.stillRunning', { title: x.title }))
  }
  return (
    <div className="flex h-11 shrink-0 items-center gap-1 border-b border-line pr-2">
      <div className="flex h-full min-w-0 flex-1 overflow-x-auto">
        {tabs.map((x) => (
          <div key={x.key} onClick={() => select(x.key)} title={x.session || x.title}
            className={`flex h-full max-w-[220px] min-w-[120px] shrink-0 items-center gap-2 border-b-2 pr-1 pl-3 ${
              x.key === current ? 'border-accent font-semibold' : 'border-transparent text-dim hover:bg-hover'}`}>
            <SessionIcon session={x.session} />
            <span className={`min-w-0 flex-1 truncate ${x.ended ? 'text-dim' : ''}`}>{x.title}</span>
            <button aria-label={t('common.close')} title={x.session ? t('terminals.tabs.closeKeeps') : t('common.close')}
              onClick={(e) => { e.stopPropagation(); shut(x) }}
              className="grid size-6 shrink-0 place-items-center rounded text-dim hover:bg-hover hover:text-text">
              <X size={14} /></button>
          </div>
        ))}
      </div>
      {tab?.session && (
        <SessionMenu key={tab.key} onChanged={onChanged}
          target={{ cluster: tab.cluster, name: tab.session, kind: tab.kind, node: tab.node, title: tab.title }} />
      )}
    </div>
  )
}

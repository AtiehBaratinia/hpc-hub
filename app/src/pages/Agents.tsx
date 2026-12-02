import { lazy, Suspense } from 'react'

import { Running } from '../components/agents/Running'
import { Tabs, type TabItem } from '../components/app/Tabs'
import type { Experiments } from '../components/app/types'
import { Spinner } from '../components/ui/Spinner'
import { t, type TextKey } from '../i18n'
import { useGo, usePageParams } from '../nav'

const Permissions = lazy(() => import('./Permissions').then((m) => ({ default: m.Permissions })))
const Schedules = lazy(() => import('./Schedules').then((m) => ({ default: m.Schedules })))
const Skills = lazy(() => import('./Skills').then((m) => ({ default: m.Skills })))
const Backup = lazy(() => import('./Backup').then((m) => ({ default: m.Backup })))

type AgentTab = 'running' | 'backup' | 'scheduled' | 'skills' | 'permissions'
/** The experimental tabs, each shown while its own switch in Settings is on. */
const EXPERIMENTAL: Partial<Record<AgentTab, keyof Experiments>> = { scheduled: 'schedules', skills: 'skills' }
const shown = (id: AgentTab, e: Experiments) => { const k = EXPERIMENTAL[id]; return !k || e[k] }
const TITLES: Record<AgentTab, TextKey> = { running: 'terminals.agents.tabs.running', backup: 'terminals.agents.tabs.backup',
  scheduled: 'terminals.agents.tabs.scheduled', skills: 'terminals.agents.tabs.skills', permissions: 'terminals.agents.tabs.permissions' }
const ALL = Object.keys(TITLES) as AgentTab[]

/** The tab to show: the one asked for, unless it's experimental and its switch is off. */
function agentTab(asked: string | undefined, experiments: Experiments): AgentTab {
  const id = ALL.find((x) => x === asked) ?? 'running'
  return shown(id, experiments) ? id : 'running'
}

export function Agents({ experiments }: { experiments: Experiments }) {
  const go = useGo()
  const tab = agentTab(usePageParams().tab, experiments)
  const tabs: TabItem<AgentTab>[] = ALL.filter((id) => shown(id, experiments)).map((id) => ({ id, title: t(TITLES[id]) }))
  return (
    <div className="flex h-full flex-col">
      <Tabs label={t('terminals.agents.tabs.label')} tabs={tabs} current={tab} onPick={(id) => go('agents', { tab: id })} />
      <div className="min-h-0 flex-1 overflow-auto">
        <Suspense fallback={<div className="grid h-64 place-items-center"><Spinner size={24} /></div>}>
          {tab === 'running' && <Running />}
          {tab === 'backup' && <Backup />}
          {tab === 'scheduled' && <Schedules />}
          {tab === 'skills' && <Skills />}
          {tab === 'permissions' && <Permissions />}
        </Suspense>
      </div>
    </div>
  )
}

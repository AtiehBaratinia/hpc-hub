// Agents: the desktop's tabs, Running, Backup, Scheduled and Skills (each while its experimental switch is on) and
// Permissions, with the desktop's Start agent menu. The tab is a page param, go('agents', { tab }), and every tab but
// Running shows one cluster at a time (the chip in the header).
import { useEffect, useRef } from 'react'

import type { TabItem } from '@shared/components/app/Tabs'
import { ClusterPicker } from '@shared/components/clusters/ClusterPicker'
import { useClusters } from '@shared/components/clusters/store'
import { t } from '@shared/i18n'
import { useGo, usePageParams } from '@shared/nav'
import { Permissions } from '../parts/agents/Permissions'
import { Running } from '../parts/agents/Running'
import { Scheduled } from '../parts/agents/Scheduled'
import { Skills } from '../parts/agents/Skills'
import { useStart } from '../parts/agents/useStart'
import { Backup } from '../parts/backup/Backup'
import { useExperiments } from '../parts/experiments'
import { Header } from '../parts/Header'
import { Tabs } from '../ui'

type AgentTab = 'running' | 'backup' | 'scheduled' | 'skills' | 'permissions'
const IDS: AgentTab[] = ['running', 'backup', 'scheduled', 'skills', 'permissions']
/** The tabs with their names, looked up when shown. */
const tabsOf = (): TabItem<AgentTab>[] => IDS.map((id) => ({ id, title: t(`phone.agents.tabs.${id}`) }))

/** The sheet a start param asks for: claude or agent:claude, ask, vscode or vscode:browser (the phone has no app). */
function startKey(start?: string): string {
  if (!start) return ''
  if (start === 'ask' || start.startsWith('agent:')) return start
  if (start.startsWith('vscode')) return 'vscode'
  return `agent:${start}`
}

export function Agents() {
  const go = useGo()
  const params = usePageParams()
  const { clusters } = useClusters()
  const experiments = useExperiments()
  const shown = (id: AgentTab) => (id !== 'scheduled' || experiments.schedules) && (id !== 'skills' || experiments.skills)
  const asked = IDS.find((id) => id === params.tab) ?? 'running'
  const tab = shown(asked) ? asked : 'running'
  const start = useStart()
  const openStart = start.open

  // go('agents', { cluster, folder, start }) from a cluster card, a project or a folder: open that window right away
  const handled = useRef<Record<string, string> | null>(null)
  useEffect(() => {
    const key = startKey(params.start)
    if (!key || !params.cluster || !clusters || handled.current === params) return
    handled.current = params
    const name = clusters.find((c) => c.id === params.cluster)?.name ?? params.cluster
    openStart(params.cluster, name, key, params.folder ?? '')
  }, [params, clusters, openStart])

  return (
    <div className="flex h-full flex-col">
      <Header title={t('phone.agents.title')} chip={tab === 'running' ? undefined : <ClusterPicker />} />
      <Tabs label={t('phone.agents.title')} current={tab} tabs={tabsOf().filter((x) => shown(x.id))}
        onPick={(x) => go('agents', { tab: x })} />
      <div className="flex min-h-0 flex-1 flex-col">
        {tab === 'running' && <Running onStart={openStart} />}
        {tab === 'backup' && <Backup />}
        {tab === 'scheduled' && <Scheduled />}
        {tab === 'skills' && <Skills />}
        {tab === 'permissions' && <Permissions />}
      </div>
      {start.sheet}
    </div>
  )
}

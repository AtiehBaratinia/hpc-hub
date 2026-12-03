// Usage: the desktop page on a phone (app/src/pages/Usage.tsx). All clusters shows the allocation and storage cards in
// one column; a cluster picked in the header has the Overview, Hours, Storage, Queues and Limits tabs, as a tab row
// that scrolls sideways when it must. Refresh sits in the header; Queues and Limits are a card per queue.
import { CircleAlert, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useActiveCluster } from '@shared/components/clusters/active'
import { useAllClusters, useOfferAllClusters } from '@shared/components/clusters/allClusters'
import { ClusterPicker } from '@shared/components/clusters/ClusterPicker'
import { NotConnected } from '@shared/components/clusters/NotConnected'
import { EmptyState } from '@shared/components/ui/EmptyState'
import { Spinner } from '@shared/components/ui/Spinner'
import { Overview } from '@shared/components/usage/Overview'
import { StorageTab } from '@shared/components/usage/StorageTab'
import { busiest } from '@shared/components/usage/summary'
import { SuTab } from '@shared/components/usage/SuTab'
import { useRemote } from '@shared/components/usage/useRemote'
import { viewOf, type View } from '@shared/components/usage/view'
import { t, type TextKey } from '@shared/i18n'
import { useGo, usePageParams } from '@shared/nav'
import type { Account, Guide, Partition, People, Storage } from '@shared/types/usage'
import { Choice } from '../parts/Choice'
import { Header } from '../parts/Header'
import { NoClusters } from '../parts/NoClusters'
import { LimitsList } from '../parts/usage/LimitsList'
import { QueueList } from '../parts/usage/QueueList'
import { IconBtn, Tabs } from '../ui'

// the names are keys, looked up when shown
const PERIODS = [['7', 'phone.usage.periods.days7'], ['30', 'phone.usage.periods.days30'],
  ['90', 'phone.usage.periods.days90'], ['365', 'phone.usage.periods.year']] as const satisfies
  readonly (readonly [string, TextKey])[]
const TABS: { id: View; title: TextKey }[] = [{ id: 'overview', title: 'phone.usage.tabs.overview' },
  { id: 'su', title: 'phone.usage.tabs.hours' }, { id: 'storage', title: 'phone.usage.tabs.storage' },
  { id: 'load', title: 'phone.usage.tabs.queues' }, { id: 'limits', title: 'phone.usage.tabs.limits' }]
// the desktop's tabs, fitted to a phone: the people's bars go (the SU and percent say it), the quota bars shrink, and
// the dotted line under SU goes because it only explains itself on hover
const PEOPLE = '[&_.w-40]:hidden [&_.cursor-help]:no-underline'
const QUOTAS = '[&_.w-40]:w-20 [&_.truncate]:whitespace-normal'
const CARDS = 'flex flex-col gap-3 px-4 pt-1 pb-6'  // Queues and Limits: a column of cards
// the overview's header: its words on their own line, then the Sort select taking the room there is
const OVERVIEW = '[&_h2+span]:basis-full [&_h2+span+span]:hidden [&_.relative:has(select)]:min-w-0 ' +
  '[&_.relative:has(select)]:flex-1 ' +
  '[&_select]:w-full'

export function Usage() {
  const { clusters, sessions, cluster, session, connected, error: clustersError, setCluster } = useActiveCluster()
  useOfferAllClusters()
  const { all, setAll } = useAllClusters()
  const params = usePageParams()
  const go = useGo()
  const [tab, setTab] = useState<View>(() => viewOf(params.tab))  // a tab asked for: the chat's Limits button
  const [days, setDays] = useState<string>('30')
  const [pick, setPick] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => { if (params.cluster) setAll(false) }, [params.cluster, setAll])  // opened for one cluster
  const id = !all && connected && cluster ? cluster.id : ''
  const single = !all && tab !== 'overview'

  const accounts = useRemote<Account[]>('usage.accounts', id && single ? { cluster: id } : null, tick)
  const list = accounts.data ?? []
  const account = list.find((a) => a.account === pick) ?? busiest(list)
  const name = account?.account ?? ''
  const ready = id && single && accounts.data
  const people = useRemote<People>('usage.people',
    ready && name ? { cluster: id, account: name, days: Number(days) } : null, tick)
  const storage = useRemote<Storage>('usage.storage', ready ? { cluster: id, account: name } : null, tick)
  const load = useRemote<Partition[]>('usage.load', id && single ? { cluster: id } : null, tick)
  const guide = useRemote<Guide>('clusters.limits', id && single && tab === 'limits' ? { cluster: id } : null, tick)
  const noAccounts = tab === 'load' || tab === 'limits'  // what these show doesn't depend on the group

  const open = (to: string, view: View, group?: string) => {
    setAll(false)
    setCluster(to)
    setTab(view)
    if (group) setPick(group)
  }

  let page
  if (clusters && !clusters.length) page = <NoClusters />
  else if (clustersError) {
    page = <EmptyState icon={CircleAlert} title={t('phone.usage.couldNotLoadClusters')} text={clustersError} report />
  }
  else if (!clusters || !cluster) page = <div className="grid h-full place-items-center"><Spinner size={24} /></div>
  else if (all) {
    page = <div className={`h-full overflow-y-auto ${OVERVIEW}`}>
      <Overview clusters={clusters} sessions={sessions} onOpen={open} inset /></div>
  } else {
    let body
    if (!connected) body = <NotConnected cluster={cluster} session={session} what={t('phone.usage.what')} />
    else if (tab === 'overview') {
      body = <div className={OVERVIEW}><Overview clusters={[cluster]} sessions={sessions} onOpen={open} inset /></div>
    } else if (!noAccounts && accounts.error) {
      body = <EmptyState icon={CircleAlert} title={t('phone.usage.couldNotReadAccounts')} text={accounts.error} report />
    } else if (!noAccounts && !accounts.data) body = <div className="grid h-full place-items-center"><Spinner size={24} /></div>
    else if (noAccounts) body = (
      <div className={CARDS}>
        {tab === 'load' && <QueueList parts={load.data} error={load.error} />}
        {tab === 'limits' && <LimitsList guide={guide.data} error={guide.error} />}
      </div>
    )
    else body = (
      <div className={`flex flex-col gap-6 px-4 pt-1 pb-6 ${tab === 'su' ? PEOPLE : QUOTAS}`}>
        {tab === 'su' && <SuTab account={account} people={people.data} error={people.error} loading={people.loading}
          period={t(PERIODS.find(([d]) => d === days)![1])}
          onPerson={(user) => go('jobs', { cluster: cluster.id, user })} />}
        {tab === 'storage' && <StorageTab storage={storage.data} error={storage.error}
          onBackup={() => go('backup', { cluster: cluster.id })} />}
      </div>
    )
    const choices = connected && single && !noAccounts && list.length > 0
    page = (
      <div className="flex h-full flex-col">
        {connected && <Tabs label={t('phone.usage.show')} current={tab} onPick={setTab}
          tabs={TABS.map((x) => ({ ...x, title: t(x.title) }))} />}
        {choices && <div className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-2">
          <Choice label={t('phone.usage.groupToBill')} value={name} onPick={setPick}
            options={list.map((a) => [a.account, a.account] as const)} className="min-w-0 flex-1" />
          {tab === 'su' && <Choice label={t('phone.usage.period')} value={days} onPick={setDays}
            options={PERIODS.map(([d, key]) => [d, t(key)] as const)} className="min-w-0 flex-1" />}
        </div>}
        <div className={`min-h-0 flex-1 overflow-y-auto ${choices ? '' : 'pt-3'}`}>{body}</div>
      </div>
    )
  }
  // Refresh in the header, for what a cluster's tabs read (the overview has its own)
  const loading = accounts.loading || people.loading || storage.loading || load.loading || guide.loading
  const refresh = !all && connected && single && (loading && (accounts.data || noAccounts)
    ? <span className="grid size-10 place-items-center"><Spinner /></span>
    : <IconBtn icon={RefreshCw} label={t('common.refresh')} onClick={() => setTick(tick + 1)} />)

  return (
    <div className="flex h-full flex-col">
      <Header title={t('phone.usage.title')} chip={<ClusterPicker />}>{refresh || null}</Header>
      <div className="min-h-0 flex-1">{page}</div>
    </div>
  )
}

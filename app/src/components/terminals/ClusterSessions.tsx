import { t } from '../../i18n'
import { shortName } from '../clusters/loginCopy'
import type { Listed, Live } from './data'
import { ListNote } from './ListNote'
import { SessionRow } from './SessionRow'
import { withKept, withOpened } from './sessionText'
import { tabKey } from './tabKey'
import type { Tab } from './tabs'
import { rowMark, runMark } from './workspace/marks'
import { SameTag } from './workspace/Notes'
import { useStore } from './workspace/store'

export function ClusterSessions({ cluster, listed, tabs, current, onRefresh }:
  { cluster: Live; listed?: Listed; tabs: Tab[]; current: string | null; onRefresh: () => void }) {
  const listing = listed?.listing
  const { spaces, runs } = useStore()
  const space = spaces[cluster.id]
  // the tabs the cluster keeps whose session died with its node, or ended, are listed too
  const items = withKept(withOpened(listing?.sessions ?? [], tabs, cluster.id), space?.tabs ?? [])
  const tip = listing?.host ? t('terminals.sessions.tip', { host: listing.host }) : undefined
  return (
    <div className="mb-2">
      <h3 title={tip} className="flex items-center gap-2 border-b border-line px-4 pt-4 pb-1.5 text-xs font-semibold
        tracking-wide text-dim uppercase">{shortName(cluster)}<SameTag cluster={cluster.id} /></h3>
      {!listing && listed?.error && <ListNote>{listed.error}</ListNote>}
      {!listing && !listed?.error && !items.length && <ListNote>{t('common.loading')}</ListNote>}
      {listing && !listing.has_tmux && !items.length && <ListNote>{t('terminals.sessions.noTmux')}</ListNote>}
      {listing && listing.has_tmux && !items.length && <ListNote>{t('terminals.sessions.none')}</ListNote>}
      {items.map((s) => {
        const tab = tabs.find((x) => x.key === tabKey(cluster.id, s.name))
        const kept = space?.tabs.find((k) => k.session === s.name)
        const listed = !!listing?.sessions.some((x) => x.name === s.name)
        return (
          <SessionRow key={s.name} cluster={cluster.id} s={s} nodes={listing?.nodes ?? null} homes={listing?.homes}
            open={!!tab} selected={current === tabKey(cluster.id, s.name)} onRefresh={onRefresh}
            mark={rowMark(listed, tab, kept, runMark(runs[cluster.id], s.name))} kept={kept}
            job={kept ? space?.jobs[kept.job] : undefined} />
        )
      })}
    </div>
  )
}

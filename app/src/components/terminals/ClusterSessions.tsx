import { t } from '../../i18n'
import { shortName } from '../clusters/loginCopy'
import type { Listed, Live } from './data'
import { ListNote } from './ListNote'
import { SessionRow } from './SessionRow'
import { withOpened } from './sessionText'
import { tabKey } from './tabKey'
import type { Tab } from './tabs'

export function ClusterSessions({ cluster, listed, tabs, current, onRefresh }:
  { cluster: Live; listed?: Listed; tabs: Tab[]; current: string | null; onRefresh: () => void }) {
  const listing = listed?.listing
  const items = withOpened(listing?.sessions ?? [], tabs, cluster.id)
  const tip = listing?.host ? t('terminals.sessions.tip', { host: listing.host }) : undefined
  return (
    <div className="mb-2">
      <h3 title={tip} className="border-b border-line px-4 pt-4 pb-1.5 text-xs font-semibold tracking-wide text-dim
        uppercase">{shortName(cluster)}</h3>
      {!listing && listed?.error && <ListNote>{listed.error}</ListNote>}
      {!listing && !listed?.error && !items.length && <ListNote>{t('common.loading')}</ListNote>}
      {listing && !listing.has_tmux && !items.length && <ListNote>{t('terminals.sessions.noTmux')}</ListNote>}
      {listing && listing.has_tmux && !items.length && <ListNote>{t('terminals.sessions.none')}</ListNote>}
      {items.map((s) => (
        <SessionRow key={s.name} cluster={cluster.id} s={s} nodes={listing?.nodes ?? null} homes={listing?.homes}
          open={tabs.some((tab) => tab.key === tabKey(cluster.id, s.name))}
          selected={current === tabKey(cluster.id, s.name)} onRefresh={onRefresh} />
      ))}
    </div>
  )
}

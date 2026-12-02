import { ChevronRight } from 'lucide-react'

import { t, tn } from '../../i18n'
import type { Cluster, Session } from '../../types'
import type { Storage } from '../../types/usage'
import { SessionDot } from '../clusters/SessionDot'
import { rowLabel } from '../files/placeWords'
import { Skeleton } from '../ui/Skeleton'
import { Bar } from './Bar'
import { CARD } from './card'
import { fullName, storageSize } from './summary'
import type { Answer } from './useEach'
import type { OpenView } from './view'

export function StorageCard({ c, s, got, onOpen }: { c: Cluster; s?: Session; got: Answer<Storage>; onOpen: OpenView }) {
  const rows = got.data?.rows ?? []
  return (
    <div className={`${CARD} px-[18px] pt-3 pb-2`}>
      <button onClick={() => onOpen(c.id, 'storage')}
        title={t('clusters.usage.storageCard.open', { cluster: fullName(c) })}
        className="-mx-2 flex items-center gap-2 rounded-md px-2 py-0.5 font-semibold hover:bg-hover">
        <SessionDot session={s} />{fullName(c)}<ChevronRight size={14} className="text-dim" />
      </button>
      {got.loading && !got.data && <div className="flex flex-col gap-3 py-3"><Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" /></div>}
      {got.error && <p className="py-2 text-sm text-dim">
        {t('clusters.usage.storageCard.couldNotRead', { error: got.error })}</p>}
      {got.data?.raw && !rows.length && <p className="py-2 text-sm text-dim">
        {t('clusters.usage.storageCard.raw')}</p>}
      {got.data && !rows.length && !got.data.raw && <p className="py-2 text-sm text-dim">
        {t('clusters.usage.storageCard.noQuotas')}</p>}
      {rows.map((r) => (
        <div key={r.label} className="py-[9px]">
          <div className="mb-1.5 flex gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{rowLabel(r)}</span>
            <span className="whitespace-nowrap tabular-nums">{storageSize(r)}</span></div>
          {r.quota > 0 && <Bar value={r.used / r.quota} mine={r.mine != null ? r.mine / r.quota : null}
            className="w-full" />}
          {(r.purged ?? 0) > 0 && <div className="mt-1 text-xs text-dim">
            {tn('clusters.usage.storageCard.purged', r.purged ?? 0)}</div>}
        </div>
      ))}
    </div>
  )
}

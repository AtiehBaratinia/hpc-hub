import { t, tx } from '../../i18n'
import type { Account } from '../../types/usage'
import { Term } from '../Term'
import { Bar } from './Bar'
import { n, pct } from './format'

export function SuSummary({ a }: { a: Account | null }) {
  if (!a) return <p className="border-y border-line px-4 py-3 text-dim">{t('clusters.usage.suSummary.noAccount')}</p>
  const vars = { account: a.account, used: n(a.used), quota: n(a.quota), pct: pct(a.used, a.quota), mine: n(a.mine),
    period: a.period, cost: n(a.used * a.rate), rate: a.rate }
  const used = <Term name="su">{t('clusters.usage.suSummary.hoursUsed')}</Term>
  return (
    <div className="flex flex-col gap-3 border-y border-line px-4 py-3">
      <div className="flex min-h-8 items-center gap-3">
        <span className="flex-1">{a.quota > 0 ? <Term name="su">{t('clusters.usage.suSummary.hoursLeft')}</Term>
          : a.period ? tx('clusters.usage.suSummary.hoursUsedIn', { hours: used, period: a.period }) : used}</span>
        <span className="text-xl font-semibold tabular-nums">{n(a.quota > 0 ? Math.max(0, a.quota - a.used) : a.used)}</span>
      </div>
      {a.quota > 0 && <Bar value={a.used / a.quota} mine={a.mine / a.quota} className="w-full" />}
      <p className="text-sm text-dim">
        {a.quota > 0 ? t(a.period ? 'clusters.usage.suSummary.usedIn' : 'clusters.usage.suSummary.used', vars)
          : a.rate ? t(a.period ? 'clusters.usage.suSummary.noLimitInCost' : 'clusters.usage.suSummary.noLimitCost', vars)
            : t(a.period ? 'clusters.usage.suSummary.noLimitIn' : 'clusters.usage.suSummary.noLimit', vars)}
      </p>
    </div>
  )
}

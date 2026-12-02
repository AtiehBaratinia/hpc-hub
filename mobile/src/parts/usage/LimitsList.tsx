// Limits on a phone: one card per queue with what most people need at a glance (the longest time, the cores and
// memory of a node, the GPU kinds as chips, what an hour costs), and the rest behind a tap. Then a card per priority.
// The words come from the desktop's limitsText.
import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { human } from '@shared/components/clusters/time'
import { n } from '@shared/components/usage/format'
import { capsText, costText, factorText } from '@shared/components/usage/limitsText'
import { t, tn } from '@shared/i18n'
import type { Guide, GuideQos, GuideQueue } from '@shared/types/usage'
import { Note, UsageCard } from './UsageCard'

/** "3 days · 128 cores per node · 502 GB per node" */
export function queueSummary(q: GuideQueue): string {
  return [q.longest === null ? t('phone.usage.limits.noTimeLimit') : human(q.longest),
    q.cores_per_node ? t('phone.usage.limits.coresPerNode', { n: n(q.cores_per_node) }) : '',
    q.memory_gb !== null ? t('phone.usage.limits.gbPerNode', { n: n(q.memory_gb) }) : ''].filter(Boolean).join(' · ')
}

/** "97 nodes · whole nodes only": the node count is said once (it was in two places). */
function about(q: GuideQueue): string {
  return [q.nodes !== null ? tn('phone.usage.limits.nodes', q.nodes) : '',
    q.max_nodes !== null && q.max_nodes !== q.nodes ? tn('phone.usage.limits.upToNodes', q.max_nodes) : '',
    q.whole_nodes ? t('phone.usage.limits.wholeNodesOnly') : '',
    q.can_be_stopped ? t('phone.usage.limits.othersCanStop') : '']
    .filter(Boolean).join(' · ')
}

/** "1 SU per core an hour", "Free". The desktop's words are matched as it says them (limitsText). */
export function costLine(q: GuideQueue): string {
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  return cost.value === 'Free' ? t('phone.usage.limits.free') : cost.value === 'Not listed'
    ? t('phone.usage.limits.costNotListed') : t('phone.usage.limits.anHour', { cost: cost.value })
}

const gpuText = (g: GuideQueue['gpus'][number]) =>
  t('phone.usage.limits.gpuCount', { count: n(g.count), type: g.type || t('phone.usage.limits.gpu') })

function Fact({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="flex items-baseline gap-3 border-t border-line py-2 first:border-t-0">
      <dt className="w-32 shrink-0 text-sm text-dim">{label}</dt>
      <dd className="min-w-0 flex-1 text-right tabular-nums [overflow-wrap:anywhere]">{value}
        {sub && <span className="block text-sm text-dim">{sub}</span>}</dd>
    </div>
  )
}

function Chips({ items }: { items: string[] }) {
  if (!items.length) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => <span key={item} className="rounded-full border border-line-strong px-2.5 py-0.5 text-sm
        tabular-nums">{item}</span>)}
    </div>
  )
}

function Queue({ q }: { q: GuideQueue }) {
  const [open, setOpen] = useState(false)
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  const perCore = q.mem_per_core_gb ? t('phone.usage.limits.atMostPerCore', { gb: q.mem_per_core_gb })
    : q.default_mem_per_core_gb ? t('phone.usage.limits.perCoreUnlessAsk', { gb: q.default_mem_per_core_gb }) : ''
  const notListed = t('phone.usage.limits.notListed')
  return (
    <UsageCard>
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full flex-col gap-2 px-4 py-3.5 text-left active:bg-pressed">
        <span className="flex w-full items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-md font-semibold ${q.up ? '' : 'text-dim'}`}>{q.name}</span>
          {q.default && <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-xs text-dim">
            {t('phone.usage.limits.default')}</span>}
          {!q.up && <span className="shrink-0 rounded-full bg-bad-bg px-2 py-0.5 text-xs text-bad">
            {t('phone.usage.limits.down')}</span>}
        </span>
        <span className="tabular-nums">{queueSummary(q)}</span>
        {about(q) && <span className="-mt-1.5 text-sm text-dim tabular-nums">{about(q)}</span>}
        <Chips items={q.gpus.map(gpuText)} />
        <span className="flex w-full items-center gap-2 text-sm">
          <span className="min-w-0 flex-1">{costLine(q)}</span>
          <span className="flex shrink-0 items-center gap-1 text-dim">
            {t(open ? 'phone.usage.limits.less' : 'phone.usage.limits.details')}
            <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} /></span>
        </span>
      </button>
      {open && (
        <dl className="border-t border-line px-4 py-1">
          <Fact label={t('phone.usage.limits.longestTime')}
            value={q.longest === null ? t('phone.usage.limits.noLimit') : human(q.longest)}
            sub={q.default_time ? t('phone.usage.limits.unlessYouAsk', { time: human(q.default_time) }) : ''} />
          <Fact label={t('phone.usage.limits.nodesAJob')} value={q.max_nodes === null ? notListed : n(q.max_nodes)} />
          <Fact label={t('phone.usage.limits.cores')} value={q.cores === null ? notListed : n(q.cores)}
            sub={q.cores_per_node ? t('phone.usage.limits.onEachNode', { n: n(q.cores_per_node) }) : ''} />
          <Fact label={t('phone.usage.limits.memoryPerNode')}
            value={q.memory_gb === null ? notListed : t('phone.usage.limits.gb', { n: n(q.memory_gb) })} sub={perCore} />
          {q.gpus.length > 0 && <Fact label={t('phone.usage.limits.gpusPerNode')}
            value={q.gpus.map(gpuText).join(', ')} />}
          <Fact label={t('phone.usage.limits.costAnHour')} value={cost.value} sub={cost.sub} />
        </dl>
      )}
    </UsageCard>
  )
}

function Priority({ q }: { q: GuideQos }) {
  const job = capsText(q.per_job), mine = capsText(q.per_user)
  return (
    <UsageCard>
      <div className="flex flex-col gap-1 px-4 py-3.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-md font-semibold">{q.name}</span>
          <span className="shrink-0 text-sm text-dim">{factorText(q.factor) === 'Free' ? t('phone.usage.limits.free')
            : t('phone.usage.limits.sus', { factor: factorText(q.factor) })}</span>
        </span>
        <span className="tabular-nums">{q.longest === null ? t('phone.usage.limits.noTimeLimit') : human(q.longest)}
          {q.queues.length > 0 && <span className="text-dim"> · {q.queues.join(', ')}</span>}</span>
        {(job || mine) && <span className="text-sm text-dim [overflow-wrap:anywhere]">
          {[job && t('phone.usage.limits.oneJobCaps', { caps: job }), mine && t('phone.usage.limits.allJobsCaps',
            { caps: mine })].filter(Boolean).join(' · ')}</span>}
      </div>
    </UsageCard>
  )
}

export function LimitsList({ guide, error }: { guide: Guide | null; error: string }) {
  const note = error ? t('phone.usage.limits.readError', { error }) : !guide ? t('phone.usage.limits.reading')
    : !guide.known ? t('phone.usage.limits.unknown')
      : guide.others ? `${t('phone.usage.limits.intro')} ${tn('phone.usage.limits.others', guide.others)}`
        : t('phone.usage.limits.intro')
  return (
    <>
      <Note>{note}</Note>
      {guide?.queues.map((q) => <Queue key={q.name} q={q} />)}
      {!!guide?.qos.length && <>
        <h2 className="px-1 pt-4 text-xs font-semibold tracking-wide text-dim uppercase">
          {t('phone.usage.limits.priorities')}</h2>
        <Note>{t('phone.usage.limits.prioritiesNote')}</Note>
        {guide.qos.map((q) => <Priority key={q.name} q={q} />)}
      </>}
    </>
  )
}

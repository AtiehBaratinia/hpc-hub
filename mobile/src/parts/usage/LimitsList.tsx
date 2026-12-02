// Limits on a phone: one card per queue with what most people need at a glance (the longest time, the cores and
// memory of a node, the GPU kinds as chips, what an hour costs), and the rest behind a tap. Then a card per priority.
// The words come from the desktop's limitsText.
import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { human } from '@shared/components/clusters/time'
import { n } from '@shared/components/usage/format'
import { capsText, costText, factorText } from '@shared/components/usage/limitsText'
import type { Guide, GuideQos, GuideQueue } from '@shared/types/usage'
import { Note, UsageCard } from './UsageCard'

const plural = (v: number, one: string) => `${n(v)} ${one}${v === 1 ? '' : 's'}`

/** "3 days · 128 cores per node · 502 GB per node" */
export function queueSummary(q: GuideQueue): string {
  return [q.longest === null ? 'No time limit' : human(q.longest),
    q.cores_per_node ? `${n(q.cores_per_node)} cores per node` : '',
    q.memory_gb !== null ? `${n(q.memory_gb)} GB per node` : ''].filter(Boolean).join(' · ')
}

/** "97 nodes · whole nodes only": the node count is said once (it was in two places). */
function about(q: GuideQueue): string {
  return [q.nodes !== null ? plural(q.nodes, 'node') : '',
    q.max_nodes !== null && q.max_nodes !== q.nodes ? `up to ${plural(q.max_nodes, 'node')} a job` : '',
    q.whole_nodes ? 'whole nodes only' : '', q.can_be_stopped ? 'other jobs can stop yours' : '']
    .filter(Boolean).join(' · ')
}

/** "1 SU per core an hour", "Free". */
export function costLine(q: GuideQueue): string {
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  return cost.value === 'Free' ? 'Free' : cost.value === 'Not listed' ? 'Cost not listed' : `${cost.value} an hour`
}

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
      {items.map((t) => <span key={t} className="rounded-full border border-line-strong px-2.5 py-0.5 text-sm
        tabular-nums">{t}</span>)}
    </div>
  )
}

function Queue({ q }: { q: GuideQueue }) {
  const [open, setOpen] = useState(false)
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  const perCore = q.mem_per_core_gb ? `At most ${q.mem_per_core_gb} GB per core`
    : q.default_mem_per_core_gb ? `${q.default_mem_per_core_gb} GB per core unless you ask` : ''
  return (
    <UsageCard>
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full flex-col gap-2 px-4 py-3.5 text-left active:bg-pressed">
        <span className="flex w-full items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-md font-semibold ${q.up ? '' : 'text-dim'}`}>{q.name}</span>
          {q.default && <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-xs text-dim">default</span>}
          {!q.up && <span className="shrink-0 rounded-full bg-bad-bg px-2 py-0.5 text-xs text-bad">down</span>}
        </span>
        <span className="tabular-nums">{queueSummary(q)}</span>
        {about(q) && <span className="-mt-1.5 text-sm text-dim tabular-nums">{about(q)}</span>}
        <Chips items={q.gpus.map((g) => `${n(g.count)} × ${g.type || 'GPU'}`)} />
        <span className="flex w-full items-center gap-2 text-sm">
          <span className="min-w-0 flex-1">{costLine(q)}</span>
          <span className="flex shrink-0 items-center gap-1 text-dim">{open ? 'Less' : 'Details'}
            <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} /></span>
        </span>
      </button>
      {open && (
        <dl className="border-t border-line px-4 py-1">
          <Fact label="Longest time" value={q.longest === null ? 'No limit' : human(q.longest)}
            sub={q.default_time ? `${human(q.default_time)} unless you ask` : ''} />
          <Fact label="Nodes a job" value={q.max_nodes === null ? 'Not listed' : n(q.max_nodes)} />
          <Fact label="Cores" value={q.cores === null ? 'Not listed' : n(q.cores)}
            sub={q.cores_per_node ? `${n(q.cores_per_node)} on each node` : ''} />
          <Fact label="Memory per node" value={q.memory_gb === null ? 'Not listed' : `${n(q.memory_gb)} GB`} sub={perCore} />
          {q.gpus.length > 0 && <Fact label="GPUs per node"
            value={q.gpus.map((g) => `${n(g.count)} × ${g.type || 'GPU'}`).join(', ')} />}
          <Fact label="Cost an hour" value={cost.value} sub={cost.sub} />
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
          <span className="shrink-0 text-sm text-dim">{factorText(q.factor) === 'Free' ? 'Free'
            : `${factorText(q.factor)} SUs`}</span>
        </span>
        <span className="tabular-nums">{q.longest === null ? 'No time limit' : human(q.longest)}
          {q.queues.length > 0 && <span className="text-dim"> · {q.queues.join(', ')}</span>}</span>
        {(job || mine) && <span className="text-sm text-dim [overflow-wrap:anywhere]">
          {[job && `One job: ${job}`, mine && `All your jobs: ${mine}`].filter(Boolean).join(' · ')}</span>}
      </div>
    </UsageCard>
  )
}

export function LimitsList({ guide, error }: { guide: Guide | null; error: string }) {
  const note = error ? `Could not read the limits: ${error}` : !guide ? 'Reading from Slurm…'
    : !guide.known ? 'Slurm did not say what this cluster allows.'
      : `The most one job can ask for on each queue you can use.${guide.others
        ? ` ${n(guide.others)} other ${guide.others === 1 ? 'queue needs' : 'queues need'} a group or priority you don't have.` : ''}`
  return (
    <>
      <Note>{note}</Note>
      {guide?.queues.map((q) => <Queue key={q.name} q={q} />)}
      {!!guide?.qos.length && <>
        <h2 className="px-1 pt-4 text-xs font-semibold tracking-wide text-dim uppercase">Priorities</h2>
        <Note>Each job runs under one priority. It can set a shorter time or a lower cap than its queue.</Note>
        {guide.qos.map((q) => <Priority key={q.name} q={q} />)}
      </>}
    </>
  )
}

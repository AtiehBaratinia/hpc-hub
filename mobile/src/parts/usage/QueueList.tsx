// Queues on a phone: one card per queue, how busy it is in big type with its bar, then the CPUs, GPUs and jobs
// running and waiting in two short lines.
import { Bar } from '@shared/components/usage/Bar'
import { n, pct } from '@shared/components/usage/format'
import type { Partition } from '@shared/types/usage'
import { Note, UsageCard } from './UsageCard'

export function QueueList({ parts, error }: { parts: Partition[] | null; error: string }) {
  const busy = (parts ?? []).reduce((s, p) => s + p.cpus_used, 0)
  const total = (parts ?? []).reduce((s, p) => s + p.cpus_total, 0)
  const note = error ? `Could not load: ${error}` : !parts ? 'Loading…'
    : `${n(busy)} of ${n(total)} CPUs busy (${pct(busy, total)}).`
  return (
    <>
      <Note>{note}</Note>
      {parts?.map((p) => (
        <UsageCard key={p.name}>
          <div className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-baseline gap-2">
              <span className={`min-w-0 flex-1 truncate text-md font-semibold ${p.up ? '' : 'text-dim'}`}>{p.name}</span>
              {!p.up && <span className="shrink-0 rounded-full bg-bad-bg px-2 py-0.5 text-xs text-bad">down</span>}
              <span className="shrink-0 font-semibold tabular-nums">{pct(p.cpus_used, p.cpus_total)}</span>
              <span className="shrink-0 text-sm text-dim">busy</span>
            </div>
            <Bar value={p.cpus_total ? p.cpus_used / p.cpus_total : 0} className="w-full" />
            <div className="flex flex-col text-sm text-dim tabular-nums">
              <span>{n(p.cpus_used)} of {n(p.cpus_total)} CPUs · {n(p.nodes)} {p.nodes === 1 ? 'node' : 'nodes'}
                {p.gpus_total > 0 && ` · ${p.gpus_used} of ${p.gpus_total} GPUs`}</span>
              <span>{n(p.running)} running · <span className={p.pending > p.running ? 'font-semibold text-text' : ''}>
                {n(p.pending)} waiting</span></span>
            </div>
          </div>
        </UsageCard>
      ))}
    </>
  )
}

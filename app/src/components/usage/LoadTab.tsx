import { t, tn } from '../../i18n'
import type { Partition } from '../../types/usage'
import { n, pct } from './format'
import { Bar } from './Bar'
import { Section } from './Section'

export function LoadTab({ parts, error }: { parts: Partition[] | null; error: string }) {
  const busy = (parts ?? []).reduce((s, p) => s + p.cpus_used, 0)
  const total = (parts ?? []).reduce((s, p) => s + p.cpus_total, 0)
  const gpus = (parts ?? []).some((p) => p.gpus_total)
  const note = error ? t('clusters.usage.load.couldNotLoad', { error }) : !parts ? t('common.loading')
    : t('clusters.usage.load.cpusBusy', { busy: n(busy), total: n(total), pct: pct(busy, total) })
  return (
    <Section note={note}>
      {parts && parts.length > 0 && (
        <div className="overflow-x-auto border-y border-line">
          <table className="w-full border-collapse text-base tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-xs whitespace-nowrap text-dim">
                <th className="py-2.5 pr-2 pl-4 font-semibold">{t('clusters.usage.load.queue')}</th>
                <th className="px-2 font-semibold">{t('clusters.usage.load.cpusBusyHead')}</th>
                {gpus && <th className="px-2 text-right font-semibold">{t('clusters.usage.load.gpus')}</th>}
                <th className="px-2 text-right font-semibold">{t('clusters.usage.load.running')}</th>
                <th className="pr-4 pl-2 text-right font-semibold">{t('clusters.usage.load.waiting')}</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.name} className="h-14 border-b border-line last:border-0">
                  <td className="pr-2 pl-4 whitespace-nowrap normal-nums">{/* tabular figures widen hyphens */}
                    <div className={p.up ? '' : 'text-dim'}>{p.name}{!p.up && ` ${t('clusters.usage.load.down')}`}</div>
                    <div className="text-sm text-dim">{tn('clusters.usage.load.nodes', p.nodes)}</div>
                  </td>
                  <td className="w-full px-2">
                    <div className="flex items-center gap-3">
                      <Bar value={p.cpus_total ? p.cpus_used / p.cpus_total : 0} className="w-full max-w-60" />
                      <span className="whitespace-nowrap">
                        {t('clusters.usage.load.ofTotal', { used: n(p.cpus_used), total: n(p.cpus_total) })}
                        <span className="text-dim"> · {pct(p.cpus_used, p.cpus_total)}</span></span>
                    </div>
                  </td>
                  {gpus && <td className="px-2 text-right whitespace-nowrap">
                    {p.gpus_total ? t('clusters.usage.load.ofTotal', { used: p.gpus_used, total: p.gpus_total })
                      : <span className="text-dim">{t('clusters.usage.load.none')}</span>}</td>}
                  <td className="px-2 text-right">{n(p.running)}</td>
                  <td className={`pr-4 pl-2 text-right ${p.pending > p.running ? 'font-semibold' : ''}`}>
                    {n(p.pending)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

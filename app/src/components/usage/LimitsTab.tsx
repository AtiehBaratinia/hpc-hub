import type { ReactNode } from 'react'

import { t, tn } from '../../i18n'
import type { Guide, GuideAccount, GuideQueue } from '../../types/usage'
import { human } from '../clusters/time'
import { n } from './format'
import { capsText, costText, factorText } from './limitsText'
import { Section } from './Section'

const HEAD = 'px-2 font-semibold'

function Cell({ value, sub }: { value: ReactNode; sub?: string }) {
  return (
    <td className="px-2 py-2.5 align-top">
      <div>{value}</div>
      {sub && <div className="text-sm text-dim">{sub}</div>}
    </td>
  )
}

const size = (v: number | null) => (v === null ? t('clusters.usage.limits.notListed') : n(v))

/** A count of jobs at once: no number is no limit. */
const jobs = (v: number | null | undefined) => (v === null || v === undefined
  ? <span className="text-dim">{t('clusters.usage.limits.noLimit')}</span> : n(v))

function about(q: GuideQueue): string {
  return [q.nodes !== null ? tn('clusters.usage.limits.nodes', q.nodes) : '',
    q.whole_nodes ? t('clusters.usage.limits.wholeNodes') : '',
    q.can_be_stopped ? t('clusters.usage.limits.canBeStopped') : ''].filter(Boolean).join(' · ')
}

function QueueRow({ q, gpus }: { q: GuideQueue; gpus: boolean }) {
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  const perNode = q.max_nodes !== 1 && q.cores_per_node
    ? t('clusters.usage.limits.perNode', { n: n(q.cores_per_node) }) : ''
  const perCore = q.mem_per_core_gb ? t('clusters.usage.limits.atMostPerCore', { gb: q.mem_per_core_gb })
    : q.default_mem_per_core_gb ? t('clusters.usage.limits.defaultPerCore', { gb: q.default_mem_per_core_gb }) : ''
  return (
    <tr className="border-b border-line last:border-0">
      <td className="py-2.5 pr-2 pl-4 align-top normal-nums">
        <div className={q.up ? '' : 'text-dim'}>{q.name}{!q.up && ` ${t('clusters.usage.limits.down')}`}
          {q.default && <span className="text-sm text-dim"> {t('clusters.usage.limits.default')}</span>}</div>
        <div className="w-[150px] text-sm text-dim">{about(q)}</div>
      </td>
      <Cell value={q.longest === null ? t('clusters.usage.limits.noLimit') : human(q.longest)}
        sub={q.default_time ? t('clusters.usage.limits.defaultTime', { time: human(q.default_time) }) : ''} />
      <Cell value={size(q.max_nodes)} />
      <Cell value={size(q.cores)} sub={perNode} />
      <Cell value={q.memory_gb === null ? t('clusters.usage.limits.notListed')
        : t('clusters.usage.limits.gb', { n: n(q.memory_gb) })} sub={perCore} />
      {gpus && <Cell value={q.gpus.length
        ? q.gpus.map((g) => t('clusters.usage.limits.gpuCount',
          { n: n(g.count), type: g.type || t('clusters.usage.limits.gpu') })).join(', ')
        : <span className="text-dim">{t('clusters.usage.limits.none')}</span>} />}
      <td className="w-[190px] py-2.5 pr-4 pl-2 align-top">
        <div>{cost.value}</div>
        {cost.sub && <div className="text-sm text-dim">{cost.sub}</div>}
      </td>
    </tr>
  )
}

/** Your group's own cap on jobs at once, naming only the counts it sets. */
function groupJobs(a: GuideAccount): string {
  const v = { group: a.name, running: a.running === null ? '' : n(a.running),
    submitted: a.submitted === null ? '' : n(a.submitted) }
  return v.running && v.submitted ? t('clusters.usage.limits.groupJobs', v)
    : v.running ? t('clusters.usage.limits.groupRunning', v)
      : v.submitted ? t('clusters.usage.limits.groupSubmitted', v) : ''
}

/** Per queue, the most one job may ask for and what it costs; then the same for each priority. Read from Slurm. */
export function LimitsTab({ guide, error }: { guide: Guide | null; error: string }) {
  const note = error ? t('clusters.usage.limits.couldNotRead', { error }) : !guide ? t('clusters.usage.limits.reading')
    : !guide.known ? t('clusters.usage.limits.unknown') : guide.saved ? t('clusters.usage.limits.saved')
      : guide.others ? tn('clusters.usage.limits.readNowOthers', guide.others) : t('clusters.usage.limits.readNow')
  const gpus = (guide?.queues ?? []).some((q) => q.gpus.length)
  const noLimit = <span className="text-dim">{t('clusters.usage.limits.noLimit')}</span>
  return (
    <>
      <Section note={note}>
        {!!guide?.queues.length && (
          <div className="overflow-x-auto border-y border-line">
            <table className="w-full border-collapse text-base tabular-nums">
              <thead>
                <tr className="border-b border-line text-left text-xs whitespace-nowrap text-dim">
                  <th className="py-2.5 pr-2 pl-4 font-semibold">{t('clusters.usage.limits.queue')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.longestTime')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.nodesHead')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.cores')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.memoryPerNode')}</th>
                  {gpus && <th className={HEAD}>{t('clusters.usage.limits.gpusPerNode')}</th>}
                  <th className="pr-4 pl-2 font-semibold">{t('clusters.usage.limits.costAnHour')}</th>
                </tr>
              </thead>
              <tbody>{guide.queues.map((q) => <QueueRow key={q.name} q={q} gpus={gpus} />)}</tbody>
            </table>
          </div>
        )}
      </Section>
      {!!guide?.qos.length && (
        <Section title={t('clusters.usage.limits.priorities')} note={[t('clusters.usage.limits.prioritiesNote'),
          ...(guide.accounts ?? []).map(groupJobs)].filter(Boolean).join(' ')}>
          <div className="overflow-x-auto border-y border-line">
            <table className="w-full border-collapse text-base tabular-nums">
              <thead>
                <tr className="border-b border-line text-left text-xs whitespace-nowrap text-dim">
                  <th className="py-2.5 pr-2 pl-4 font-semibold">{t('clusters.usage.limits.priority')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.longestTime')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.oneJob')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.allJobs')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.runningAtOnce')}</th>
                  <th className={HEAD}>{t('clusters.usage.limits.submittedAtOnce')}</th>
                  <th className="pr-4 pl-2 font-semibold">{t('clusters.usage.limits.sus')}</th>
                </tr>
              </thead>
              <tbody>
                {guide.qos.map((q) => (
                  <tr key={q.name} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-2 pl-4 align-top normal-nums">
                      <div>{q.name}</div>
                      <div className="text-sm text-dim">{q.queues.join(', ')}</div>
                    </td>
                    <Cell value={q.longest === null ? t('clusters.usage.limits.noLimit') : human(q.longest)} />
                    <Cell value={capsText(q.per_job) || noLimit} />
                    <Cell value={capsText(q.per_user) || noLimit} />
                    <Cell value={jobs(q.running)} />
                    <Cell value={jobs(q.submitted)} />
                    <td className="py-2.5 pr-4 pl-2 align-top">{factorText(q.factor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  )
}

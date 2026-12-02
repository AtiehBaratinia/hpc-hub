// Learn about queues on a phone: the desktop's two tables (usage/LimitsTab.tsx) as one block per queue and priority.
import { Fragment, type ReactNode } from 'react'

import { human } from '@shared/components/clusters/time'
import { n } from '@shared/components/usage/format'
import { capsText, costText, factorText } from '@shared/components/usage/limitsText'
import { t, tn } from '@shared/i18n'
import type { Guide, GuideQueue } from '@shared/types/usage'
import { Section } from '../../ui'

const size = (v: number | null) => (v === null ? t('phone.usage.limits.notListed') : n(v))
const long = (m: number | null) => (m === null ? t('phone.usage.limits.noLimit') : human(m))

function Block({ title, sub, facts }: { title: ReactNode; sub?: string; facts: [string, ReactNode, string?][] }) {
  return (
    <div className="border-b border-line px-5 py-2.5">
      <div className="font-semibold">{title}</div>
      {sub && <div className="text-sm text-dim">{sub}</div>}
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
        {facts.map(([label, value, hint]) => (
          <Fragment key={label}>
            <dt className="text-dim">{label}</dt>
            <dd className="min-w-0 text-right">{value}{hint && <div className="text-sm text-dim">{hint}</div>}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  )
}

function queueFacts(q: GuideQueue, gpus: boolean): [string, ReactNode, string?][] {
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0)
  return [
    [t('phone.usage.limits.longestTime'), long(q.longest),
      q.default_time ? t('phone.usage.limits.unlessYouAsk', { time: human(q.default_time) }) : undefined],
    [t('phone.usage.limits.nodesLabel'), size(q.max_nodes)],
    [t('phone.usage.limits.cores'), size(q.cores), q.max_nodes !== 1 && q.cores_per_node
      ? t('phone.usage.limits.onEachNode', { n: n(q.cores_per_node) }) : undefined],
    [t('phone.usage.limits.memoryPerNode'), q.memory_gb === null ? t('phone.usage.limits.notListed')
      : t('phone.usage.limits.gb', { n: n(q.memory_gb) }),
    q.mem_per_core_gb ? t('phone.usage.limits.atMostPerCore', { gb: q.mem_per_core_gb })
      : q.default_mem_per_core_gb ? t('phone.usage.limits.perCoreUnlessAsk', { gb: q.default_mem_per_core_gb })
        : undefined],
    ...(gpus ? [[t('phone.usage.limits.gpusPerNode'), q.gpus.length ? q.gpus.map((g) => t('phone.usage.limits.gpuCount',
      { count: n(g.count), type: g.type || t('phone.usage.limits.gpu') })).join(', ')
      : <span className="text-dim">{t('phone.usage.limits.none')}</span>] as [string, ReactNode]] : []),
    [t('phone.usage.limits.costAnHour'), cost.value, cost.sub || undefined],
  ]
}

const about = (q: GuideQueue) => [q.nodes !== null ? tn('phone.usage.limits.nodes', q.nodes) : '',
  q.whole_nodes ? t('phone.usage.limits.wholeNodesOnly') : '',
  q.can_be_stopped ? t('phone.usage.limits.othersCanStop') : ''].filter(Boolean).join(' · ')

export function QueueGuide({ guide, error }: { guide: Guide | null; error: string }) {
  const note = error ? t('phone.usage.limits.readError', { error }) : !guide ? t('phone.usage.limits.reading')
    : !guide.known ? t('phone.usage.limits.unknown')
      : guide.others ? `${t('phone.usage.limits.introNow')} ${tn('phone.usage.limits.others', guide.others)}`
        : t('phone.usage.limits.introNow')
  const gpus = (guide?.queues ?? []).some((q) => q.gpus.length)
  return (
    <>
      <p className="px-5 pb-1 text-sm text-dim">{note}</p>
      {!!guide?.queues.length && <Section>
        {guide.queues.map((q) => (
          <Block key={q.name} sub={about(q)} title={<span className={q.up ? '' : 'text-dim'}>{q.name}
            {!q.up && ` ${t('phone.usage.limits.downNote')}`}
            {q.default && <span className="text-sm font-normal text-dim"> {t('phone.usage.limits.default')}</span>}</span>}
            facts={queueFacts(q, gpus)} />
        ))}
      </Section>}
      {!!guide?.qos.length && <Section title={t('phone.usage.limits.priorities')}
        note={t('phone.usage.limits.prioritiesNote')}>
        {guide.qos.map((q) => (
          <Block key={q.name} title={q.name} sub={q.queues.join(', ')} facts={[
            [t('phone.usage.limits.longestTime'), long(q.longest)],
            [t('phone.usage.limits.oneJob'), capsText(q.per_job)
              || <span className="text-dim">{t('phone.usage.limits.noLimit')}</span>],
            [t('phone.usage.limits.allJobsTogether'), capsText(q.per_user)
              || <span className="text-dim">{t('phone.usage.limits.noLimit')}</span>],
            [t('phone.usage.limits.susLabel'), factorText(q.factor)],
          ]} />
        ))}
      </Section>}
    </>
  )
}

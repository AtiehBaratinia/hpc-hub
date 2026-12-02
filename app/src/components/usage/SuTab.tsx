import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import { t, tn } from '../../i18n'
import type { Account, People } from '../../types/usage'
import { List } from '../ui/List'
import { Row } from '../ui/Row'
import { Spinner } from '../ui/Spinner'
import { Bar } from './Bar'
import { n, pct } from './format'
import { Section } from './Section'
import { SuSummary } from './SuSummary'

export function SuTab({ account, people, error, loading, period, onPerson }: {
  account: Account | null; people: People | null; error: string; loading: boolean; period: string
  onPerson?: (user: string) => void
}) {
  const [idleOpen, setIdleOpen] = useState(false)
  const all = people?.people ?? []
  const active = all.filter((p) => p.hours > 0)
  const idle = all.filter((p) => p.hours <= 0)
  const total = all.reduce((s, p) => s + p.charged, 0)
  const hours = all.reduce((s, p) => s + p.hours, 0)
  const note = error ? t('clusters.usage.suTab.couldNotLoad', { error })
    : !people ? t('clusters.usage.suTab.loading', { period })
    : t('clusters.usage.suTab.total', { total: n(total), hours: n(hours) })

  return (
    <>
      <Section><SuSummary a={account} /></Section>
      {account && (
        <Section title={t('clusters.usage.suTab.whoUsed')} note={<span className="inline-flex items-center gap-2">
          {loading && people && <Spinner size={14} />}{note}</span>}>
          {people && (
            <List>
              {active.map((p) => (
                <Row key={p.user} onClick={onPerson ? () => onPerson(p.user) : undefined}
                  title={<span>{p.name || p.user}{p.user === people.me
                    && <span className="text-dim"> {t('clusters.usage.suTab.you')}</span>}</span>}
                  subtitle={t('clusters.usage.suTab.personHours', { user: p.user, hours: n(p.hours) })}
                  suffix={<>
                    <span className="w-36 text-right text-base tabular-nums">
                      {t('clusters.usage.suTab.su', { su: n(p.charged) })} · <span className="text-dim">
                        {pct(p.charged, total)}</span></span>
                    <Bar value={total ? p.charged / total : 0} />
                  </>} />
              ))}
              {!active.length && <Row title={t('clusters.usage.suTab.nobody')} />}
            </List>
          )}
        </Section>
      )}
      {idle.length > 0 && (
        <section className="flex flex-col">
          <button onClick={() => setIdleOpen(!idleOpen)} className="flex min-h-12 items-center gap-3 border-y
            border-line px-4 text-left hover:bg-hover active:bg-pressed">
            <span className="flex-1">{tn('clusters.usage.suTab.idle', idle.length)}</span>
            <ChevronDown size={16} aria-label={t(idleOpen ? 'common.hide' : 'common.show')}
              className={`text-dim transition-transform ${idleOpen ? 'rotate-180' : ''}`} />
          </button>
          {idleOpen && <List>{idle.map((p) => <Row key={p.user} title={p.name || p.user} subtitle={p.user} />)}</List>}
        </section>
      )}
    </>
  )
}

import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { t, tn } from '../../../../i18n'
import type { Changes } from '../../../../types/history'
import { Avatar } from '../ui/Avatar'
import { Counts } from '../ui/Counts'
import { VersionPicker } from '../versions/VersionPicker'
import { AskButton } from './AskButton'
import type { DetailProps } from './Detail'

export function CompareHead(p: DetailProps & { from: string; to: string; changes: Changes | null; switcher: ReactNode
  onAsk: () => void }) {
  const { from, to, commits, refs, state } = p
  const lo = from === '' ? -1 : commits.findIndex((c) => c.hash === from)
  const hi = to === '' ? -1 : commits.findIndex((c) => c.hash === to)
  const between = lo >= 0 ? commits.slice(Math.max(0, hi), lo) : []
  const authors = [...new Set(between.map((c) => c.author))]
  const names = authors.length > 1
    ? t('latex.history.compareHead.names', { list: authors.slice(0, -1).join(', '), last: authors[authors.length - 1] })
    : authors[0]
  return (
    <div className="shrink-0 border-b border-line px-6 pt-3.5 pb-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg text-dim">{t('latex.history.compareHead.compare')}</span>
        <VersionPicker value={from} commits={commits} refs={refs} head={state.head} allowNow={false}
          onPick={(v) => p.onSel({ kind: 'compare', from: v, to })} onPickInList={() => p.onPickInList('from')} />
        <ArrowRight size={16} className="text-dim" />
        <VersionPicker value={to} commits={commits} refs={refs} head={state.head} allowNow
          onPick={(v) => p.onSel({ kind: 'compare', from, to: v })} onPickInList={() => p.onPickInList('to')} />
        {to !== '' && <button onClick={() => p.onSel({ kind: 'compare', from: to, to: from })} aria-label={t('latex.history.compareHead.swap')}
          title={t('latex.history.compareHead.swap')} className="grid size-8 place-items-center rounded-md text-dim hover:bg-hover"><ArrowLeftRight size={15} /></button>}
        <span className="flex-1" />
        <AskButton onClick={p.onAsk} label={t('latex.history.compareHead.ask')} />
        {p.switcher}
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm text-dim">
        <span className="flex -space-x-1">{authors.slice(0, 4).map((a) => <Avatar key={a} name={a} size={20} />)}</span>
        {(between.length > 0 || to === '') && <span>{between.length > 0
          ? tn(to === '' && state.changes.length ? 'latex.history.compareHead.commitsByPlus' : 'latex.history.compareHead.commitsBy',
            between.length, { names: names ?? '' })
          : t('latex.history.compareHead.notCommitted')} ·</span>}
        {p.changes && <span>{tn('latex.history.compareHead.files', p.changes.files.length)} <Counts added={p.changes.added}
          removed={p.changes.removed} /></span>}
      </div>
    </div>
  )
}

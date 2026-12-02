// The copies started from Projects (the shared store keeps them while you look elsewhere), with progress and a
// button to stop a running one (after Keep copying / Stop copy) or clear a finished one.
import { X } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'

import { getCopies, setCopies, subscribe } from '@shared/components/projects/copies'
import { size as formatSize } from '@shared/components/files/format'
import { t } from '@shared/i18n'
import { call } from '@shared/rpc'
import { useClusters } from '@shared/components/clusters/store'
import { ConfirmSheet, Section } from '../../ui'
import { withShortNames } from '../code/util'

export function Copies() {
  const list = useSyncExternalStore(subscribe, getCopies)
  const { clusters } = useClusters()
  const [stop, setStop] = useState<(typeof list)[number] | null>(null)
  if (!list.length) return null
  return (
    <Section title={t('phone.projects.copies.title')}>
        {list.map((c) => {
          const part = c.total ? Math.min(1, c.done / c.total) : 0
          const bytes = c.total > 0 && !c.finished && !c.title.endsWith('Globus')
            ? ` · ${t('phone.projects.copies.bytes', { done: formatSize(c.done), total: formatSize(c.total) })}` : ''
          return (
            <div key={c.id} className="flex items-center gap-2 border-b border-line py-2 pl-4">
              <div className="min-w-0 flex-1">
                <div className="break-all">{withShortNames(c.title, clusters)}</div>
                {!c.finished && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                    <div className="h-full rounded-full bg-text" style={{ width: `${part * 100}%` }} />
                  </div>
                )}
                <div className={`mt-1 text-sm ${c.error ? 'text-bad' : 'text-dim'}`}>{c.status}{bytes}</div>
              </div>
              <button aria-label={c.finished ? t('phone.projects.copies.clear') : t('phone.projects.copies.stop')}
                onClick={() => c.finished ? setCopies(getCopies().filter((x) => x.id !== c.id)) : setStop(c)}
                className="grid size-12 shrink-0 place-items-center rounded-full text-dim active:bg-pressed">
                <X size={20} /></button>
            </div>
          )
        })}
      {stop && <ConfirmSheet danger keep={t('phone.projects.copies.keep')} confirm={t('phone.projects.copies.stop')}
        title={t('phone.projects.copies.stopTitle', { name: stop.title.split(':')[0] })}
        text={t('phone.projects.copies.stopText')} onClose={() => setStop(null)}
        onConfirm={() => void call('projects.cancel_copy', { id: stop.id }).catch(() => {})} />}
    </Section>
  )
}

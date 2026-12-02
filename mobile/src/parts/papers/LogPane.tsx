// The build log, from Recompile's arrow: errors and warnings from the last build (tap one to jump to its line), and the
// raw log. The desktop's Logs, in a window.
import { AlertTriangle, ChevronRight, CircleX, Info, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { counts } from '@shared/components/latex/issues'
import { Spinner } from '@shared/components/ui/Spinner'
import { t, tn } from '@shared/i18n'
import type { BuildDone, Issue } from '@shared/types/latex'
import { Button, Dialog } from '../../ui'

const LOOK = {
  error: { icon: CircleX, bar: 'border-l-bad', text: 'text-bad', label: 'phone.papers.log.error' },
  warning: { icon: AlertTriangle, bar: 'border-l-line-strong', text: 'text-dim', label: 'phone.papers.log.warning' },
  box: { icon: Info, bar: 'border-l-line', text: 'text-dim', label: 'phone.papers.log.badBox' },
} as const

export function LogPane({ running, log, last, onGo, onStop, onClose }:
  { running: boolean; log: string; last: BuildDone | null; onGo: (i: Issue) => void; onStop: () => void; onClose: () => void }) {
  const issues = last?.issues ?? []
  const [raw, setRaw] = useState(running || !issues.length)
  const end = useRef<HTMLDivElement>(null)
  const { errors, warnings } = counts(issues)
  useEffect(() => { if (running) setRaw(true) }, [running])
  useEffect(() => { if (raw && running) end.current?.scrollIntoView({ block: 'end' }) }, [log, raw, running])

  return (
    <Dialog title={t('phone.papers.log.title')} onClose={onClose}>
      <div className="px-5">
      <div className="mb-2 flex min-h-10 items-center gap-2">
        {running ? <span className="flex flex-1 items-center gap-2 text-dim"><Spinner size={16} /> {t('phone.papers.log.building')}</span>
          : last ? <span className={`flex-1 font-semibold ${last.ok ? '' : 'text-bad'}`}>
              {last.stopped ? t('phone.papers.log.stopped') : last.ok ? t('phone.papers.log.builtIn', { seconds: last.seconds })
                : t('phone.papers.log.failed')}</span>
          : <span className="flex-1 text-dim">{t('phone.papers.log.nothing')}</span>}
        {running && <Button icon={Square} small onClick={onStop}>{t('phone.papers.log.stop')}</Button>}
      </div>
      {!running && last && (
        <div className="mb-3 flex gap-2 text-sm">
          <span className={`rounded-full border px-3 py-1 font-semibold ${errors ? 'border-bad text-bad'
            : 'border-line-strong text-dim'}`}>
            {tn('phone.papers.log.errors', errors)}</span>
          <span className="rounded-full border border-line-strong px-3 py-1 font-semibold text-dim">
            {tn('phone.papers.log.warnings', warnings)}</span>
        </div>
      )}
      <div className="-mx-5 border-t border-line">
        {issues.map((i, n) => {
          const L = LOOK[i.level]
          return (
            <button key={n} onClick={() => onGo(i)} disabled={!i.line}
              className={`flex min-h-14 w-full gap-3 border-b border-l-4 border-b-line ${L.bar} px-4 py-3 text-left
                enabled:active:bg-pressed`}>
              <L.icon size={20} className={`mt-0.5 shrink-0 ${L.text}`} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold [overflow-wrap:anywhere]">{i.message}</span>
                <span className="block text-sm text-dim">
                  {(() => {
                    const where = `${t(L.label)}${i.file ? ` · ${i.file}` : ''}`
                    return i.line ? t('phone.papers.log.atLine', { where, line: i.line }) : where
                  })()}</span>
              </span>
            </button>
          )
        })}
      </div>
      {(log || running) && (
        <div className="mt-3">
          <button onClick={() => setRaw(!raw)} className="flex min-h-10 items-center gap-1 font-semibold text-dim">
            <ChevronRight size={16} className={raw ? 'rotate-90' : ''} /> {t('phone.papers.log.raw')}</button>
          {raw && <pre className="mt-1 whitespace-pre-wrap rounded-[10px] bg-soft p-3 font-mono text-xs leading-[17px]
            select-text [overflow-wrap:anywhere]">{log || ' '}</pre>}
          <div ref={end} />
        </div>
      )}
      </div>
    </Dialog>
  )
}

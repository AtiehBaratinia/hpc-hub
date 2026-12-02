import { AlertTriangle, ChevronRight, CircleX, Info, Square, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { t, tn, type TextKey } from '../../i18n'
import type { BuildDone, Issue } from '../../types/latex'
import { Button } from '../ui/Button'
import { Spinner } from '../ui/Spinner'
import { counts } from './issues'

const LOOK = {
  error: { icon: CircleX, bar: 'border-l-bad', text: 'text-bad', label: 'latex.logs.level.error' },
  warning: { icon: AlertTriangle, bar: 'border-l-warn', text: 'text-warn', label: 'latex.logs.level.warning' },
  box: { icon: Info, bar: 'border-l-line', text: 'text-dim', label: 'latex.logs.level.box' },
} satisfies Record<string, { icon: unknown; bar: string; text: string; label: TextKey }>

/** "Error · results.tex, line 12": the kind, then the file and the line when the log names them. */
function whereOf(i: Issue, level: string) {
  if (i.file && i.line) return t('latex.logs.where.fileLine', { level, file: i.file, line: i.line })
  if (i.file) return t('latex.logs.where.file', { level, file: i.file })
  if (i.line) return t('latex.logs.where.line', { level, line: i.line })
  return level
}

export function Logs({ running, log, last, onGo, onStop, onClose }:
  { running: boolean; log: string; last: BuildDone | null; onGo: (i: Issue) => void; onStop: () => void;
    onClose: () => void }) {
  const issues = last?.issues ?? []
  const [raw, setRaw] = useState(running || !issues.length)
  const end = useRef<HTMLPreElement>(null)
  const { errors, warnings } = counts(issues)
  useEffect(() => { if (raw && running) end.current?.scrollIntoView({ block: 'end' }) }, [log, raw, running])

  return (
    <div className="flex h-full flex-col bg-window">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3 text-sm">
        <span className="font-semibold">{t('latex.logs.title')}</span>
        {running ? <span className="flex items-center gap-2 text-dim"><Spinner size={14} /> {t('latex.logs.building')}</span>
          : last && <span className={last.ok ? 'text-dim' : 'text-bad'}>
            {last.stopped ? t('latex.logs.stopped') : last.ok ? t('latex.logs.builtIn', { seconds: last.seconds })
              : t('latex.logs.failed')}</span>}
        <span className="flex-1" />
        {running && <Button className="!h-7 text-sm" onClick={onStop}><Square size={14} /> {t('latex.logs.stop')}</Button>}
        <button aria-label={t('latex.logs.back')} title={t('latex.logs.back')} onClick={onClose}
          className="grid size-7 place-items-center rounded-md hover:bg-hover"><X size={16} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {!running && last && (
          <div className="mb-3 flex gap-2 text-sm">
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${errors ? 'bg-bad-bg text-bad' : 'bg-pill text-dim'}`}>
              {tn('latex.logs.errors', errors)}</span>
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${warnings ? 'bg-warn-bg text-warn' : 'bg-pill text-dim'}`}>
              {tn('latex.logs.warnings', warnings)}</span>
          </div>
        )}
        {!running && !last && <p className="py-6 text-center text-sm text-dim">{t('latex.logs.nothingYet')}</p>}
        <div className="flex flex-col gap-2">
          {issues.map((i, n) => {
            const L = LOOK[i.level]
            return (
              <button key={n} onClick={() => onGo(i)} disabled={!i.line}
                className={`flex gap-2.5 rounded-lg border border-line border-l-4 ${L.bar} bg-card p-2.5 text-left
                  shadow-[var(--shadow-card)] enabled:hover:bg-hover`}>
                <L.icon size={16} className={`mt-0.5 shrink-0 ${L.text}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold [overflow-wrap:anywhere]">{i.message}</div>
                  <div className="text-xs text-dim">{whereOf(i, t(L.label))}</div>
                </div>
              </button>
            )
          })}
        </div>
        {(log || running) && (
          <div className="mt-3">
            <button onClick={() => setRaw(!raw)} className="flex items-center gap-1 text-sm font-semibold text-dim
              hover:text-text"><ChevronRight size={14} className={raw ? 'rotate-90' : ''} /> {t('latex.logs.rawLog')}</button>
            {raw && <pre ref={end} className="mt-2 max-h-none whitespace-pre-wrap rounded-lg bg-view p-3 font-mono
              text-xs leading-[17px] select-text [overflow-wrap:anywhere]">{log || ' '}</pre>}
          </div>
        )}
      </div>
    </div>
  )
}

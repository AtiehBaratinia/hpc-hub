import { BookOpenText, Columns2, FileText, ScrollText } from 'lucide-react'
import type { ReactNode } from 'react'

import { t } from '../../i18n'

export type View = 'editor' | 'split' | 'pdf' | 'reader' | 'history'

const VIEWS = [['editor', 'latex.viewSwitch.editor', FileText], ['split', 'latex.viewSwitch.split', Columns2],
  ['pdf', 'latex.viewSwitch.pdf', ScrollText], ['reader', 'latex.viewSwitch.reader', BookOpenText]] as const

/** Editor, Both, PDF, Reader; `more` holds the History tab. */
export function ViewSwitch({ view, onView, more }: { view: View; onView: (v: View) => void; more: ReactNode }) {
  return (
    <div role="radiogroup" aria-label={t('latex.viewSwitch.label')}
      className="flex gap-[3px] rounded-lg border border-line-strong p-[3px]">
      {VIEWS.map(([v, key, I]) => (
        <button key={v} role="radio" aria-checked={view === v} onClick={() => onView(v)} title={t(key)}
          className={`flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm ${view === v
            ? 'bg-accent font-semibold text-on-accent' : 'text-dim hover:bg-hover hover:text-text'}`}>
          <I size={14} /> {t(key)}</button>
      ))}
      {more}
    </div>
  )
}

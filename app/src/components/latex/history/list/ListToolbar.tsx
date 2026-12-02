import { GitCompareArrows, MoreHorizontal, Search, StickyNote } from 'lucide-react'
import { useState } from 'react'

import { t } from '../../../../i18n'
import type { GitState, SavedSetting } from '../../../../types/history'
import { SavedSettings } from '../versions/SavedSettings'

type Props = {
  state: GitState
  query: string
  onQuery: (q: string) => void
  onCompare: () => void
  notesOpen: boolean
  openNotes: number
  onNotes: () => void
  onSetting: (mode: SavedSetting) => void
}

export function ListToolbar({ state, query, onQuery, onCompare, notesOpen, openNotes, onNotes, onSetting }: Props) {
  const [settings, setSettings] = useState(false)
  return (
    <div className="relative flex shrink-0 items-center gap-2 p-2.5">
      <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-pill px-2.5">
        <Search size={15} className="text-dim" />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder={t('latex.history.listToolbar.search')}
          aria-label={t('latex.history.listToolbar.search')} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint" />
      </label>
      <button onClick={onCompare}
        className="flex h-9 items-center gap-1.5 rounded-lg bg-pill px-3 text-sm font-semibold hover:bg-pressed">
        <GitCompareArrows size={15} /> {t('latex.history.listToolbar.compare')}</button>
      <button onClick={onNotes} aria-pressed={notesOpen} title={t('latex.history.listToolbar.notes')}
        className={`relative grid size-9 shrink-0 place-items-center rounded-lg ${notesOpen ? 'bg-selected'
          : 'bg-pill hover:bg-pressed'}`}>
        <StickyNote size={16} />
        {openNotes > 0 && <span className="note-pin absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center
          rounded-full px-1 text-[10px] font-semibold">{openNotes}</span>}</button>
      <button onClick={() => setSettings(!settings)} aria-label={t('latex.history.listToolbar.savedVersions')} title={t('latex.history.listToolbar.savedVersions')}
        className={`grid size-9 place-items-center rounded-lg ${settings ? 'bg-selected' : 'bg-pill hover:bg-pressed'}`}>
        <MoreHorizontal size={16} /></button>
      {settings && <SavedSettings value={state.saved} user={state.login} branch={state.branch}
        onPick={onSetting} onClose={() => setSettings(false)} />}
    </div>
  )
}

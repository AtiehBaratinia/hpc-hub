import { Clock, Columns2, Download, Eye, Globe, Pencil, Play, RefreshCw, Save, Search, Send, Sparkles } from 'lucide-react'

import type { MdMode } from '../../markdown/viewMode'
import { Button } from '../../ui/Button'
import { IconButton } from '../../ui/IconButton'
import { isDirty, type OpenFile } from '../store'
import { isPage } from './here'
import { MOD } from './mod'
import { isLog, linesLabel } from './text'

const MODES = [['edit', 'Edit', Pencil, false], ['split', 'Split', Columns2, false], ['preview', 'Preview', Eye, true]] as const

/** Edit, Split or Preview, for a Markdown file. */
function MdSwitch({ mode, onMode }: { mode: MdMode; onMode: (m: MdMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Show as" className="flex shrink-0 gap-0.5 rounded-lg border border-line-strong p-0.5">
      {MODES.map(([m, label, I, key]) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => onMode(m)}
          title={key ? `${label} (${MOD}Shift+V)` : label}
          className={`flex h-[26px] items-center gap-1.5 rounded-md px-2 text-sm ${mode === m
            ? 'bg-accent font-semibold text-on-accent' : 'font-medium text-dim hover:bg-hover hover:text-text'}`}>
          <I size={14} /> {label}</button>
      ))}
    </div>
  )
}

/** The bar over the open file: its path and what you can do with it. md: how a Markdown file shows. */
export function FileBar({ file, selection, slurm, following, asking, badge, md, onMd, onExplain, onSubmit, onFollow,
  onReload, onFind, onAsk, onSave, onBrowse, onDownload }: {
  file: OpenFile; selection: { from: number; to: number; count: number }; slurm: boolean; following: boolean
  asking: boolean; badge: number; md: MdMode | null; onMd: (m: MdMode) => void; onExplain: () => void
  onSubmit: () => void; onFollow: () => void; onReload: () => void; onFind: () => void; onAsk: () => void
  onSave: () => void; onBrowse: () => void; onDownload: () => void
}) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-2">
      <span className="min-w-0 flex-1 truncate px-1 font-mono text-xs text-dim" title={file.path}>{file.path}</span>
      {md && <MdSwitch mode={md} onMode={onMd} />}
      {md && <span className="mx-1 h-[18px] w-px shrink-0 bg-line" />}
      {selection.count > 0 && md !== 'preview' && (
        <Button size="sm" kind="ghost" onClick={onExplain}>
          <Sparkles size={14} /> Explain lines {linesLabel(selection.from, selection.to)}
        </Button>
      )}
      {slurm && file.writable && (
        <Button size="sm" kind="ghost" onClick={onSubmit}><Send size={14} /> Submit job</Button>
      )}
      {isLog(file.path) && (
        <Button size="sm" kind={following ? 'secondary' : 'ghost'} onClick={onFollow}>
          {following ? <Clock size={14} /> : <Play size={14} />}
          {following ? 'Following' : 'Follow'}</Button>
      )}
      {isPage(file.path) && (
        <Button size="sm" kind="ghost" onClick={onBrowse} title="See this page in your browser">
          <Globe size={14} /> Open in browser</Button>
      )}
      <IconButton icon={Download} label="Download to this computer" small onClick={onDownload} />
      <IconButton icon={RefreshCw} label="Reload from the cluster" small onClick={onReload} />
      <IconButton icon={Search} label={`Find (${MOD}F)`} small onClick={onFind} />
      <button type="button" onClick={onAsk} aria-pressed={asking} title="Ask an agent about this file"
        className={`relative flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold transition-colors
          duration-90 ${asking ? 'bg-selected' : 'hover:bg-hover'}`}>
        Ask
        {badge > 0 && (
          <span className="grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[11px] text-white">
            {badge}</span>
        )}
      </button>
      <Button size="sm" kind={isDirty(file) ? 'primary' : 'ghost'} disabled={!isDirty(file) || !file.writable}
        onClick={onSave} title={`Save (${MOD}S)`}><Save size={14} /> Save</Button>
    </div>
  )
}

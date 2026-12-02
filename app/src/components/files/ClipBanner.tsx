import { ClipboardPaste, X } from 'lucide-react'

import { t, tn, tx } from '../../i18n'
import type { Held } from '../../types/files'

export function ClipBanner({ held, canPaste, onPaste, onDrop }:
  { held: Held; canPaste: boolean; onPaste: () => void; onDrop: () => void }) {
  const { items, move } = held
  const what = <b>{items.length === 1 ? items[0].name : tn('code.files.items', items.length)}</b>
  return (
    <div className="flex min-h-12 shrink-0 items-center gap-3 border-b border-line bg-soft px-4 py-1.5">
      <p className="min-w-0 flex-1 text-base">
        {move ? tx(items.length === 1 ? 'code.files.clip.movingOne' : 'code.files.clip.movingMany',
          { what, cluster: items[0].clusterName })
          : tx('code.files.clip.copied', { what, cluster: items[0].clusterName })}
      </p>
      <button onClick={onPaste} disabled={!canPaste}
        className="flex h-9 shrink-0 items-center gap-2 rounded-lg bg-accent px-3.5 font-semibold text-on-accent
          hover:bg-accent-hover disabled:opacity-40">
        <ClipboardPaste size={16} /> {move ? t('code.files.clip.moveHere') : t('code.files.clip.pasteHere')}
      </button>
      <button onClick={onDrop} aria-label={move ? t('code.files.clip.cancelMove') : t('code.files.clip.forgetCopy')}
        title={move ? t('code.files.clip.cancelMove') : t('code.files.clip.forgetCopy')}
        className="grid size-8 shrink-0 place-items-center rounded-md text-dim hover:bg-hover hover:text-text">
        <X size={16} /></button>
    </div>
  )
}

import { ArrowRightLeft, CircleCheck, CircleX, Globe, Laptop, X } from 'lucide-react'

import { t } from '../../i18n'
import type { Transfer } from '../../types/files'
import { line } from './transferLine'

export function TransferRow({ t: x, onX }: { t: Transfer; onX: () => void }) {
  const fraction = x.total ? Math.min(1, x.done / x.total) : 0
  const failed = x.finished && !!x.error
  const Icon = x.finished ? (failed ? CircleX : CircleCheck) : x.how === 'globus' ? Globe
    : x.how === 'laptop' ? Laptop : ArrowRightLeft
  const cancelling = x.status === 'Cancelling…'
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Icon size={18} className={`shrink-0 ${failed ? 'text-bad' : 'text-dim'}`} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-base" title={x.title}>{x.title}</div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-pill">
          <div className={`h-full rounded-full transition-[width] duration-300 ${
            failed ? 'bg-bad' : 'bg-text'} ${
            !x.finished && !x.total ? 'w-1/3 animate-pulse' : ''}`}
            style={x.finished ? { width: '100%' } : x.total ? { width: `${fraction * 100}%` } : undefined} />
        </div>
        <div className="mt-1 truncate text-sm text-dim">{line(x)}</div>
      </div>
      <button onClick={onX} disabled={cancelling} title={x.finished ? t('code.files.transfer.remove') : t('common.cancel')}
        aria-label={x.finished ? t('code.files.transfer.remove') : t('common.cancel')}
        className="grid size-8 shrink-0 place-items-center rounded-md text-dim hover:bg-hover hover:text-text
          disabled:opacity-40">
        <X size={16} />
      </button>
    </div>
  )
}

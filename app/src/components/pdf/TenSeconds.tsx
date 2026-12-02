import { RotateCcw, RotateCw } from 'lucide-react'

import { t } from '../../i18n'

export function TenSeconds({ back, disabled, onClick }: { back?: boolean; disabled: boolean; onClick: () => void }) {
  const Icon = back ? RotateCcw : RotateCw
  const label = back ? t('latex.pdf.tenSeconds.back') : t('latex.pdf.tenSeconds.forward')
  return (
    <button aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className="flex h-7 shrink-0 items-center gap-0.5 rounded-md px-1.5 text-xs font-semibold tabular-nums
        hover:bg-hover disabled:opacity-40">
      {back && <Icon size={14} />}10{!back && <Icon size={14} />}
    </button>
  )
}

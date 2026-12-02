import { Loader2 } from 'lucide-react'

import { t } from '../../../i18n'
import type { Mark } from './marks'

/** The words of a mark: red "Node gone", grey "Ended", or a small spinner while it waits, starts or attaches. None for
 *  a live session (its icon's dot says it). small: under a tab's name. */
export function StateMark({ mark, small = false, className = '' }: { mark: Mark; small?: boolean; className?: string }) {
  const size = small ? 'text-[11px] leading-[14px]' : 'text-sm'
  if (mark === 'gone' || mark === 'ended') {
    return (
      <span className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${size} ${
        mark === 'gone' ? 'text-bad' : 'text-dim'} ${className}`}>
        <span className={`size-[7px] shrink-0 rounded-full ${mark === 'gone' ? 'bg-current'
          : 'shadow-[inset_0_0_0_1.5px_currentColor]'}`} />
        {mark === 'gone' ? t('terminals.bringBack.mark.gone') : t('terminals.bringBack.mark.ended')}
      </span>
    )
  }
  if (mark === 'waiting' || mark === 'starting' || mark === 'attaching') {
    return (
      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-dim ${size} ${className}`}>
        <Loader2 size={small ? 10 : 12} className="shrink-0 animate-spin" />
        {t(`terminals.bringBack.mark.${mark}`)}
      </span>
    )
  }
  return null
}

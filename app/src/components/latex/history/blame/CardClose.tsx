import { X } from 'lucide-react'

import { t } from '../../../../i18n'

export function CardClose({ onClose }: { onClose: () => void }) {
  return <button onClick={onClose} aria-label={t('latex.history.cardClose.label')} className="grid size-7 place-items-center rounded-md text-dim
    hover:bg-hover"><X size={15} /></button>
}

import { Check } from 'lucide-react'

import { t } from '../../i18n'

export const Tick = ({ on }: { on: boolean }) =>
  on ? <Check size={18} aria-label={t('common.chosen')} className="shrink-0" /> : <span className="w-[18px]" />

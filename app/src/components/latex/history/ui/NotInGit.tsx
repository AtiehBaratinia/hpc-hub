import { History as HistoryIcon } from 'lucide-react'

import { t } from '../../../../i18n'
import { Center } from './Center'

export function NotInGit() {
  return <Center><HistoryIcon size={36} strokeWidth={1.25} className="text-dim" />
    <p className="font-semibold">{t('latex.history.notInGit.title')}</p>
    <p className="max-w-sm text-center text-sm text-dim">{t('latex.history.notInGit.text')}</p></Center>
}

import { t } from '../../i18n'
import type { Transfer } from '../../types/files'
import type { How } from './PasteDialog'

export const finishedMessage = (x: Transfer) =>
  x.error ? (x.error === 'Cancelled' ? t('code.files.copy.cancelled') : t('code.files.copy.failed', { error: x.error }))
    : t('code.files.copy.done', { name: x.title.split(':')[0] })

export const startedMessage = (sameCluster: boolean, how: How, name: string) =>
  sameCluster ? t('code.files.copy.copying', { name }) : how === 'globus' ? t('code.files.copy.sentToGlobus')
    : t('code.files.copy.copyingBelow')

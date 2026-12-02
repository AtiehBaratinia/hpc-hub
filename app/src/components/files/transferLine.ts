import { t } from '../../i18n'
import type { Transfer } from '../../types/files'
import { size } from './format'

export function line(x: Transfer): string {
  if (x.status) return x.status
  return t('code.files.transfer.progress', { done: size(x.done), total: x.total ? size(x.total) : '?' })
}

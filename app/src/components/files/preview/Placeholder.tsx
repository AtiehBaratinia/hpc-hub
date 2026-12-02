import { FileQuestion, FileType, ImageOff } from 'lucide-react'

import { t } from '../../../i18n'
import type { Entry } from '../../../types/files'
import { Button } from '../../ui/Button'
import { kind } from '../format'
import { Note } from './Note'

export function Placeholder({ entry, onOpen }: { entry: Entry; onOpen: () => void }) {
  const k = kind(entry)
  if (k === 'pdf') {
    return <Note icon={FileType} title={t('code.files.preview.bigPdf')} text={t('code.files.preview.bigPdfText')}
      action={<Button kind="primary" onClick={onOpen}>{t('common.open')}</Button>} />
  }
  if (k === 'image') return <Note icon={ImageOff} title={t('code.files.preview.tooBig')} text={t('code.files.preview.openToSee')} />
  return <Note icon={FileQuestion} title={t('code.files.preview.none')} text={t('code.files.preview.noneForType')} />
}

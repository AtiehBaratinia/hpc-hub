import { useState } from 'react'

import { t } from '../../i18n'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Field } from './Field'

export function NewFolder({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState('')
  const ok = !!name.trim() && !name.includes('/')
  const create = () => ok && onCreate(name.trim())
  return (
    <Dialog title={t('clusters.globus.newFolder.title')} onClose={onClose} width={380}
      actions={<><Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button kind="primary" disabled={!ok} onClick={create}>{t('clusters.globus.newFolder.create')}</Button></>}>
      <Field autoFocus className="w-full" placeholder={t('clusters.globus.newFolder.placeholder')} value={name}
        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
    </Dialog>
  )
}

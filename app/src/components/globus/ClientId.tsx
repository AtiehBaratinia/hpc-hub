import { useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { GlobusStatus } from '../../types/globus'
import { Button } from '../ui/Button'
import { useToast } from '../useToast'
import { Field } from './Field'

export function ClientId({ value, onSaved }: { value: string; onSaved: (s: GlobusStatus) => void }) {
  const toast = useToast()
  const [id, setId] = useState(value)
  const save = () => call<GlobusStatus>('globus.set_client', { id }).then(onSaved)
    .catch((e: Error) => toast(t('clusters.globus.clientId.couldNotSave', { error: e.message })))
  return (
    <div className="flex w-full gap-2">
      <Field className="flex-1 font-mono text-sm" placeholder={t('clusters.globus.clientId.placeholder')} value={id}
        onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && id.trim() && save()} />
      <Button kind="suggested" disabled={!id.trim() || id.trim() === value} onClick={save}>{t('common.save')}</Button>
    </div>
  )
}

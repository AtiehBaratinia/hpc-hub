import { LogIn, LogOut } from 'lucide-react'
import { useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { GlobusCluster, GlobusStatus } from '../../types/globus'
import { shortName } from '../clusters/loginCopy'
import { EDialog } from '../e/EDialog'
import { Field as EField } from '../e/Field'
import { List } from '../e/List'
import { MainButton } from '../e/MainButton'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { useToast } from '../useToast'
import { help } from './format'
import { RestartRow } from './RestartRow'

export function SettingsDialog({ status, onClose, onChange, onSignIn, onChoose }: {
  status: GlobusStatus; onClose: () => void; onChange: (s: GlobusStatus) => void; onSignIn: () => void
  onChoose: (c: GlobusCluster) => void
}) {
  const toast = useToast()
  const [advanced, setAdvanced] = useState(false)
  const [id, setId] = useState(status.client_id)
  const signOut = () => call<GlobusStatus>('globus.logout')
    .then((s) => { toast(t('clusters.globus.settings.signedOut')); onChange(s) })
    .catch((e: Error) => toast(t('clusters.globus.settings.couldNotSignOut', { error: e.message })))
  const saveId = () => call<GlobusStatus>('globus.set_client', { id: id.trim() })
    .then((s) => { toast(t('clusters.globus.settings.clientIdSaved')); onChange(s); setAdvanced(false) })
    .catch((e: Error) => toast(t('clusters.globus.settings.couldNotSave', { error: e.message })))
  const own = status.clusters.filter((c) => c.personal)

  if (advanced) {
    return (
      <EDialog title={t('clusters.globus.settings.advanced')} width={520} onClose={onClose} onBack={() => setAdvanced(false)}
        actions={<MainButton disabled={!id.trim() || id.trim() === status.client_id} onClick={saveId}>
          {t('clusters.globus.settings.saveClientId')}</MainButton>}>
        <div className="px-5">
          <EField label={t('clusters.globus.settings.clientIdLabel')} value={id}
            onChange={(e) => setId(e.target.value)} />
          <p className="pt-2 text-sm text-dim">{help()}</p>
        </div>
      </EDialog>
    )
  }
  return (
    <EDialog title={t('clusters.globus.settings.title')} width={520} onClose={onClose}
      actions={<MainButton onClick={onClose}>{t('common.done')}</MainButton>}>
      <List>
        {status.signed_in
          ? <Row icon={LogOut} label={t('clusters.globus.settings.signOut')} onPress={signOut} />
          : <Row icon={LogIn} label={t('clusters.globus.settings.signIn')} opens onPress={onSignIn} />}
      </List>
      {status.signed_in && <Section title={t('clusters.globus.settings.collections')}
        note={t('clusters.globus.settings.collectionsNote')}>
        {status.clusters.map((c) => (
          <Row key={c.id} label={shortName(c)} opens
            value={c.collection_id ? c.collection_name : t('clusters.globus.settings.notSet')}
            onPress={() => onChoose(c)} />
        ))}
      </Section>}
      {status.signed_in && own.length > 0 && <Section title={t('clusters.globus.settings.connect')}
        note={t('clusters.globus.settings.connectNote')}>
        {own.map((c) => <RestartRow key={c.id} cluster={c} />)}
      </Section>}
      <Section><Row label={t('clusters.globus.settings.advanced')} sub={t('clusters.globus.settings.advancedSub')} opens
        onPress={() => setAdvanced(true)} /></Section>
    </EDialog>
  )
}

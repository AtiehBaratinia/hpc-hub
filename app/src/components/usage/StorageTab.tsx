import { t } from '../../i18n'
import type { Storage } from '../../types/usage'
import { rowKind } from '../files/placeWords'
import { List } from '../ui/List'
import { QuotaRow } from './QuotaRow'
import { Section } from './Section'

export function StorageTab({ storage, error, onBackup }:
  { storage: Storage | null; error: string; onBackup?: () => void }) {
  const note = error ? t('clusters.usage.storageTab.couldNotLoad', { error }) : !storage ? t('common.loading') : ''
  return (
    <Section note={note}>
      {storage && storage.rows.length > 0 && <List>{storage.rows.map((r) => <QuotaRow key={r.label} r={r}
        onBackup={rowKind(r) === 'scratch' ? onBackup : undefined} />)}</List>}
      {storage?.raw && <pre className="overflow-auto rounded-lg bg-soft p-4 font-mono text-sm select-text">
        {storage.raw}</pre>}
    </Section>
  )
}

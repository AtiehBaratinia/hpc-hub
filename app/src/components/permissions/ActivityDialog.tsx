import { t } from '../../i18n'
import type { LockStatus } from '../../types/permissions'
import { EDialog } from '../e/EDialog'
import { List } from '../e/List'
import { Row } from '../e/Row'

export function ActivityDialog({ status, onClose }: { status: LockStatus; onClose: () => void }) {
  return (
    <EDialog title={t('clusters.permissions.activity.title')} width={640} onClose={onClose}>
      {status.log.length
        ? <List>{status.log.map((l, i) => <Row key={i} label={<span className="font-mono text-sm select-text">{l}</span>} />)}
          </List>
        : <p className="px-5 pb-3 text-dim">{t('clusters.permissions.activity.nothing')}</p>}
    </EDialog>
  )
}

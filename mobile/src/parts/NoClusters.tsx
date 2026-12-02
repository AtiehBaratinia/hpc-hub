// A page that shows a cluster's data, before any cluster is set up.
import { Server } from 'lucide-react'

import { t } from '@shared/i18n'
import { usePhoneNav } from '../nav'
import { Button, EmptyState } from '../ui'

export function NoClusters() {
  const { open } = usePhoneNav()
  return <EmptyState icon={Server} title={t('phone.noClusters.title')} text={t('phone.noClusters.text')}
    action={<Button kind="primary" onClick={() => open('clusters')}>
      {t('phone.noClusters.goToClusters')}</Button>} />
}

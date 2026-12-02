import { ArrowLeftRight } from 'lucide-react'

import { t } from '../../i18n'
import type { GlobusStatus } from '../../types/globus'
import { EmptyState } from '../ui/EmptyState'
import { ClientId } from './ClientId'
import { help } from './format'

export function SetUp({ onSaved }: { onSaved: (s: GlobusStatus) => void }) {
  return (
    <EmptyState icon={ArrowLeftRight} title={t('clusters.globus.setUp.title')} text={help()}
      action={<div className="mt-2 w-full max-w-md"><ClientId value="" onSaved={onSaved} /></div>} />
  )
}

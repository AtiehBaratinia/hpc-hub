import { ArrowLeftRight, LogIn } from 'lucide-react'

import { t } from '../../i18n'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'

export function SignIn({ onSignIn }: { onSignIn: () => void }) {
  return (
    <EmptyState icon={ArrowLeftRight} title={t('clusters.globus.signIn.title')}
      text={t('clusters.globus.signIn.text')}
      action={<Button kind="primary" onClick={onSignIn}><LogIn size={16} />{t('clusters.globus.signIn.button')}</Button>} />
  )
}

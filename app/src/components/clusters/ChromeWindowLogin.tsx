import { t } from '../../i18n'
import type { Question } from '../../types/clusters'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { SignInWaiting } from './SignInWaiting'

/** Signing in in our own Chrome window: the backend sees the sign-in at once and closes the window. */
export function ChromeWindowLogin({ q, onAnswer }: { q: Question; onAnswer: (a: string | null) => void }) {
  const cancel = () => onAnswer(null)
  return (
    <EDialog title={q.title ?? t('clusters.signIn.vpnTitle', { name: q.name })} onClose={cancel} width={460} actions={<>
      <EButton onClick={cancel}>{t('clusters.signIn.stop')}</EButton>
      <EButton className="flex-1" onClick={() => onAnswer('in-app')}>{t('clusters.chromeLogin.inApp')}</EButton>
    </>}>
      <SignInWaiting title={t('clusters.chromeLogin.title')} text={t('clusters.chromeLogin.text')} />
    </EDialog>
  )
}

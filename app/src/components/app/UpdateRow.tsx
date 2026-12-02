// Settings' Check for updates row: asks GitHub now, says what it found, and opens the update window when there is one.
import { t } from '../../i18n'
import { Row } from '../e/Row'
import { checkUpdates, openUpdateDialog, useUpdateState } from './updates'

export function UpdateRow({ onOpen }: { onOpen: () => void }) {
  const s = useUpdateState()
  const ready = 'version' in s && s.version && s.kind !== 'error' ? s.version : ''
  const sub = s.kind === 'checking' ? t('app.update.checking')
    : ready ? t('app.update.versionReady', { version: ready })
    : s.kind === 'none' ? t('app.update.newest')
    : s.kind === 'error' ? s.text
    : undefined
  return (
    <Row label={ready ? t('app.update.title') : t('app.update.check')} sub={sub} opens={!!ready}
      onPress={() => {
        if (ready) { onOpen(); openUpdateDialog() } else if (s.kind !== 'checking') void checkUpdates()
      }} />
  )
}

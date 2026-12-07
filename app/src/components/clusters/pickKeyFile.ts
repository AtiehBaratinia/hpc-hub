import { inTauri } from '../app/platform'
import { t } from '../../i18n'

/** A private key file from the system's file dialog, starting in ~/.ssh. */
export async function pickKeyFile(): Promise<string | null> {
  if (!inTauri) return '/home/jdoe/.ssh/lab_ed25519'  // design preview
  const { open } = await import('@tauri-apps/plugin-dialog')
  const { homeDir, join } = await import('@tauri-apps/api/path')
  const start = await homeDir().then((h) => join(h, '.ssh'))
    .catch(() => undefined)  // quiet: the dialog opens in its usual folder
  const got = await open({ title: t('clusters.login.pickKey'), defaultPath: start, multiple: false, directory: false })
  return typeof got === 'string' ? got : null
}

import { invoke } from '@tauri-apps/api/core'

import { t } from '../../i18n'
import { inTauri } from './platform'

export const restarted = () => t('app.update.restarted')

/** The window just came back after the process drawing it stopped (window_crash.rs): what to tell you, once. */
export async function restartNote(): Promise<string | null> {
  if (!inTauri) return null
  const back = await invoke<boolean>('window_restarted').catch(() => false)
  return back ? restarted() : null
}

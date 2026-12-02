// What Settings > Updates and help > Check for updates says, and what its button does, for each state of the update
// check (updates.ts): the app's own check, the same one that runs by itself twice a day.
import { t } from '../../i18n'
import type { UpdateState } from './updates'

/** check: the button asks GitHub now; update: it opens the update window (an update is ready, or on its way in);
 *  busy: the button waits (checking, or installing). */
export type UpdateLine = { sub?: string; action: 'check' | 'update' | 'busy' }

/** version: the one installed ("" until the backend says). */
export function updateLine(s: UpdateState, version: string): UpdateLine {
  switch (s.kind) {
    case 'checking': return { sub: t('app.update.checking'), action: 'busy' }
    case 'available': return { sub: t('app.update.versionReady', { version: s.version }), action: 'update' }
    case 'downloading': return { sub: t('app.update.downloading'), action: 'update' }
    case 'installing': return { sub: t('app.update.installing'), action: 'busy' }
    case 'error': return { sub: s.text, action: s.version ? 'update' : 'check' }
    case 'none': return { sub: version ? t('app.settings.youHaveNewest', { version }) : t('app.update.newest'),
      action: 'check' }
    default: return { sub: version ? t('app.settings.youHave', { version }) : undefined, action: 'check' }
  }
}

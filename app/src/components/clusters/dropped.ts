import { t } from '../../i18n'
import type { Session } from '../../types/clusters'

/** The connection was lost (the laptop slept, the network changed): not a failed sign-in, nothing to report.
 * The card's detail is session.py's LOST (backend.connect.lost), put into the app's language as it arrived (rpc.ts),
 * so it is compared with that text in the same language, never with the English. */
export function dropped(s: Session | undefined): boolean {
  return s?.state === 'Error' && s.detail === t('backend.connect.lost')
}

import type { Session } from '../../types/clusters'

/** The connection was lost (the laptop slept, the network changed): not a failed sign-in, nothing to report.
 * session.py's LOST is this text. */
export function dropped(s: Session | undefined): boolean {
  return s?.state === 'Error' && s.detail === 'Connection lost'
}

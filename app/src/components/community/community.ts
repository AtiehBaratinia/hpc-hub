// The community site's sign-in, as the backend tells it (hpc_hub/core/community.py): who you are there and whether
// the reports you send from HPC Hub earn points yet. Used by the Report window and Settings > Help.
import { t } from '../../i18n'

export type CommunityStatus = {
  signed_in: boolean
  masked?: string  // j***@example.edu
  state?: string  // verified (on the waitlist), approved, declined; '' when the site couldn't be asked
  name?: string | null
  credit?: boolean | null  // on the leaderboard
}

export const SIGNED_OUT: CommunityStatus = { signed_in: false }

/** How you show on the site: your username, else the masked email. */
export const whoOf = (s: CommunityStatus) => s.name || s.masked || ''

/** One plain line on what your reports earn now. Waiting for approval is said plainly: no points until then. */
export function standing(s: CommunityStatus): string {
  if (!s.signed_in) return t('app.community.notSignedInNote')
  if (s.state === 'approved') return s.name && s.credit ? t('app.community.counting', { name: s.name }) : t('app.community.noName')
  if (s.state === 'verified') return t('app.community.waiting')
  if (s.state === 'declined') return t('app.community.declined')
  return t('app.community.unknown')
}

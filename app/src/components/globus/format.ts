import { t } from '../../i18n'

const REDIRECT = 'https://auth.globus.org/v2/web/auth-code'

/** How to make your own Globus app, for its Client ID. */
export const help = () => t('clusters.globus.help', { url: REDIRECT })
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-10-21 14:02" as Oct 21 14:02, or Oct 21 2025 in another year. */
export function shortDate(when: string, now = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(when)
  if (!m) return when
  const day = `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`
  return Number(m[1]) === now.getFullYear() ? `${day} ${m[4]}` : `${day} ${m[1]}`
}

/** The code Globus shows after sign-in, also when the whole page address was pasted. */
export function pastedCode(text: string): string {
  const s = text.trim()
  if (s.startsWith(REDIRECT)) {
    try { return new URL(s).searchParams.get('code') ?? '' } catch { return '' }
  }
  return /^[A-Za-z0-9_-]{8,200}$/.test(s) ? s : ''
}

/** Clipboard text that is probably a code (long enough not to be some other copied word). */
export function looksLikeCode(text: string): boolean {
  const code = pastedCode(text)
  return !!code && (code.length >= 20 || code !== text.trim())
}

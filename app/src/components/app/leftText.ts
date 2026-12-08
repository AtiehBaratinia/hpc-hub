// "24 min left", "1 h 23 min left": a node's time left (its own file: the chat bar's tests need no window)
import { t } from '../../i18n'

export function leftText(seconds: number): string {
  const m = Math.floor(seconds / 60)
  if (m < 60) return t('app.watch.minLeft', { m })
  const h = Math.floor(m / 60)
  return h < 48 ? t('app.watch.hoursLeft', { h, m: m % 60 }) : t('app.watch.daysLeft', { d: Math.floor(h / 24) })
}

import { t } from '../../i18n'

/** "Low", "Standard", "High (mygroup)" for low, standard, high_mygroup; "Default" for none. */
export function priorityName(qos?: string): string {
  const q = (qos ?? '').trim()
  if (!q) return t('clusters.priority.default')
  const high = /^high_(.+)$/.exec(q)
  if (high) return t('clusters.priority.high', { group: high[1] })
  return q.charAt(0).toUpperCase() + q.slice(1).replaceAll('_', ' ')
}

/** A group to bill, "(default)" after Slurm's default one; "Default" for none picked. */
export function groupName(account?: string, fallback = ''): string {
  const a = (account ?? '').trim()
  if (a) return a === fallback ? t('clusters.priority.defaultGroup', { group: a }) : a
  return fallback ? t('clusters.priority.defaultGroup', { group: fallback }) : t('clusters.priority.default')
}

/** The queue and its priority as one value: "general, Low"; a priority named like its queue says nothing. */
export function queueText(queue?: string, qos?: string): string {
  const q = (queue ?? '').trim(), b = (qos ?? '').trim()
  return [q, b && b !== q ? priorityName(b) : ''].filter(Boolean).join(', ') || t('clusters.priority.default')
}

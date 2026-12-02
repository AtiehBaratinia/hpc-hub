import { t } from '../../../i18n'
import type { GuideQueue } from '../../../types/usage'
import { n } from '../../usage/format'
import { costText } from '../../usage/limitsText'
import { human } from '../time'

/** What one job can get on a queue, for its row in the list: time, cores, memory, cost. Unknown numbers are left out. */
export function queueLine(q: GuideQueue): string {
  const memory = q.max_nodes !== 1 ? 'clusters.node.queue.upToMemoryPerNode' as const : 'clusters.node.queue.upToMemory' as const
  const cost = costText(q.billing, q.whole_nodes, q.gpus.length > 0).value
  // 'Not listed' is costText's word for no cost; the pieces are a list, joined by the dot
  const line = [q.longest !== null && t('clusters.node.queue.upToTime', { time: human(q.longest) }),
    q.cores !== null && t('clusters.node.queue.upToCores', { n: n(q.cores) }),
    q.memory_gb !== null && t(memory, { gb: n(q.memory_gb) }), cost !== 'Not listed' && cost]
    .filter(Boolean).join(' · ')
  return line.charAt(0).toUpperCase() + line.slice(1)
}

/** The line, then what is easy to miss about the queue. */
export function queueHint(q: GuideQueue): string {
  return [queueLine(q), q.whole_nodes && t('clusters.node.queue.wholeNodes'),
    q.can_be_stopped && t('clusters.node.queue.canBeStopped')].filter(Boolean).join('. ')
}

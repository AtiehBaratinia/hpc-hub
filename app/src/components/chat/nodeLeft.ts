// The time the chat's node has left, next to its name in the chat's top bar (2026-12-08: the owner picked design A
// of hpc-hub-review/mockups/chat-time-left.html). Yellow under 10 minutes, red under 3.
import { t } from '../../i18n'
import { leftText } from '../app/leftText'

export type NodeLeft = { text: string; tone: '' | 'warn' | 'bad'; tip: string }

/** null when it isn't known, or the chat isn't on the node the cluster has now (an old one, or none). */
export function nodeLeft(node: string | undefined, session: { node?: string; job?: string; connected?: boolean } | undefined,
  seconds: number | null, now = new Date()): NodeLeft | null {
  if (seconds === null || !node || !session?.connected || session.node !== node) return null
  const ends = new Date(now.getTime() + seconds * 1000)
  return {
    text: leftText(seconds),
    tone: seconds < 180 ? 'bad' : seconds < 600 ? 'warn' : '',
    tip: t('terminals.chat.view.endsAt', { node, job: session.job ?? '',
      time: ends.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }),
  }
}

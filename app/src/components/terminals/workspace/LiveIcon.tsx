import { t } from '../../../i18n'
import { SessionIcon } from '../SessionIcon'
import { isDead, type Mark } from './marks'

/** The session's icon with its mark: a green dot when it runs, greyed when it died or ended. */
export function LiveIcon({ mark, session, agent, size = 16 }: { mark: Mark; session?: string; agent?: string
  size?: number }) {
  return (
    <span className={`relative inline-grid shrink-0 ${isDead(mark) ? 'opacity-45 grayscale' : ''}`}>
      <SessionIcon session={session} agent={agent} size={size} />
      {mark === 'live' && <span role="img" aria-label={t('terminals.bringBack.mark.live')}
        title={t('terminals.bringBack.mark.live')}
        className="absolute -right-[3px] -bottom-[3px] size-2 rounded-full bg-ok-dot ring-2 ring-window" />}
    </span>
  )
}

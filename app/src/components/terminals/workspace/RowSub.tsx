import type { ReactNode } from 'react'

import { t } from '../../../i18n'
import type { Mark } from './marks'
import { StateMark } from './StateMark'
import type { DeadJob, KeptTab } from './types'
import { clock } from './words'

/** A row's grey line in Sessions when its session isn't running: "Node gone · n0042 · job 812345", "Ended · finished
 *  at 13:40", or what it is with a spinner while it comes back. Else the usual line (otherwise). */
export function RowSub({ mark, kept, job, what, node, otherwise }: { mark: Mark; kept?: KeptTab; job?: DeadJob
  what: string; node: string; otherwise: ReactNode }) {
  const dot = ' · '
  if (mark === 'gone' && kept) {
    const where = kept.node || job?.node || ''
    return <><StateMark mark="gone" />{where && dot + where}{kept.job && dot + t('terminals.job.id', { id: kept.job })}</>
  }
  if (mark === 'ended' && kept) {
    return <><StateMark mark="ended" />{kept.ended ? dot + t('terminals.bringBack.row.finishedAt', { time: clock(kept.ended) }) : ''}</>
  }
  if (mark === 'waiting') return <>{what}{dot}<StateMark mark="waiting" /></>
  if (mark === 'starting' || mark === 'attaching') return <>{what}{node && dot + node}{dot}<StateMark mark={mark} /></>
  return otherwise
}

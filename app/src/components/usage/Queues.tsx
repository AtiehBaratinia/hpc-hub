import { t } from '../../i18n'
import type { Cluster } from '../../types'
import type { Partition } from '../../types/usage'
import { shortName } from '../clusters/loginCopy'
import { fullName, queueText } from './summary'
import type { Answer } from './useEach'
import type { OpenView } from './view'

export function Queues({ shown, load, onOpen }: { shown: Cluster[]; load: (id: string) => Answer<Partition[]>; onOpen: OpenView }) {
  if (!shown.length) return null
  return (
    <p className="text-sm text-dim">
      {t('clusters.usage.queues.now')}{' '}
      {shown.map((c, i) => {
        const got = load(c.id)
        const text = got.data ? queueText(got.data) : got.error ? t('clusters.usage.queues.notRead') : '…'
        return (
          <span key={c.id}>{i > 0 && ' · '}
            <button onClick={() => onOpen(c.id, 'load')} title={t('clusters.usage.queues.open', { cluster: fullName(c) })}
              className="hover:text-text hover:underline">
              {t('clusters.usage.queues.line', { cluster: shortName(c), status: text })}</button>
          </span>
        )
      })}
    </p>
  )
}

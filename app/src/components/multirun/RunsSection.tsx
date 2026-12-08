import { RefreshCw } from 'lucide-react'

import { useCall, useEvent } from '../../hooks'
import { t } from '../../i18n'
import type { RunList } from '../../types/multirun'
import { IconButton } from '../ui/IconButton'
import { Spinner } from '../ui/Spinner'
import { RunBoard } from './RunBoard'

/** The Jobs page's Runs: each run on several clusters found in your projects. Nothing shows while there are none. */
export function RunsSection() {
  const { data, error, loading, reload } = useCall<RunList>('multirun.runs')
  useEvent<{ connected: boolean }>('session', (s) => { if (s.connected && !data?.runs.length) reload() })
  if (!data?.runs.length) return null
  return (
    <section className="px-4 pt-1 pb-3" aria-label={t('multirun.section.title')}>
      <div className="flex items-center gap-2 pb-2">
        <h2 className="flex-1 text-xs font-semibold tracking-wide text-dim uppercase">{t('multirun.section.title')}</h2>
        {loading ? <span className="grid size-9 place-items-center"><Spinner /></span>
          : <IconButton icon={RefreshCw} label={t('multirun.section.refresh')} onClick={reload} />}
      </div>
      {error && <p className="pb-2 text-sm text-bad">{t('multirun.section.couldNotList', { error })}</p>}
      {data.errors.map((e) => <p key={e} className="pb-2 text-sm text-dim">{e}</p>)}
      {data.runs.map((r) => <RunBoard key={`${r.cluster}/${r.id}`} run={r} />)}
    </section>
  )
}

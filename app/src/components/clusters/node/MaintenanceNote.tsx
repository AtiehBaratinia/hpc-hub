import { useEffect, useState } from 'react'

import { t } from '../../../i18n'
import { call } from '../../../rpc'
import type { Maintenance } from '../../../types/clusters'
import { EButton } from '../../e/EButton'
import { Note } from '../../e/Note'
import { human } from '../time'
import { runsInto, shortened, whenText } from './maintenance'

/** Shown when the time asked for runs into booked maintenance: shorten the job to end before it, or keep it and wait.
 *  The choice is yours; nothing changes unless you press Shorten. */
export function MaintenanceNote({ cluster, asked, onShorten }: {
  cluster: string; asked: number; onShorten: (minutes: number) => void
}) {
  const [m, setM] = useState<Maintenance | null>(null)
  const [kept, setKept] = useState<number | null>(null)
  useEffect(() => { call<Maintenance | null>('clusters.maintenance', { cluster }).then(setM).catch(() => setM(null)) }, [cluster])
  if (!m || !runsInto(m, asked) || kept === asked) return null
  if (m.active) return <Note>{t('clusters.node.maintenance.underWay')}</Note>
  const fits = shortened(m.minutes_left)
  return (
    <div className="pb-3"><Note action={fits > 0 && <div className="flex flex-wrap gap-2">
      <EButton small onClick={() => onShorten(fits)}>{t('clusters.node.maintenance.shorten', { time: human(fits) })}</EButton>
      <EButton small kind="quiet" onClick={() => setKept(asked)}>
        {t('clusters.node.maintenance.keep', { time: human(asked) })}</EButton>
    </div>}>
      <span className="font-semibold text-text">{t('clusters.node.maintenance.starts', { when: whenText(m) })}</span>{' '}
      {t('clusters.node.maintenance.wontFit', { time: human(asked) })}
      {fits > 0 && <>{' '}{t('clusters.node.maintenance.canStart')}</>}
    </Note></div>
  )
}

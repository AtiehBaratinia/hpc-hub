import { t } from '../../i18n'
import { Amount } from './Amount'
import { dhm } from './range'

export function Duration({ total }: { total: number }) {
  const [d, h, m] = dhm(total)
  const parts = ([[d, t(d === 1 ? 'app.e.unitDay' : 'app.e.unitDays')], [h, t('app.e.unitH')], [m, t('app.e.unitMin')]] as const)
    .filter(([n]) => n > 0)
  if (!parts.length) return <Amount n={0} unit={t('app.e.unitMin')} />
  return <>{parts.map(([n, unit], i) => <span key={unit}>{i > 0 && ' '}<Amount n={n} unit={unit} /></span>)}</>
}

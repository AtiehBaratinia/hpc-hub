import { t } from '../../i18n'
import { Segments } from '../e/Segments'
import { BIG, type How } from './copyPlan'
import { CopyStep } from './CopyStep'
import { NOTE } from './noteClass'

type Props = { dstName: string; same: boolean; how: How; onHow: (how: How) => void; files: number; missing: string
  cant?: string }

export function CopyHow({ dstName, same, how, onHow, files, missing, cant }: Props) {
  if (same) {
    return <p className={NOTE}>{t('app.projects.copy.sameCluster', { name: dstName })}</p>
  }
  const sync = how === 'globus'
  return (
    <CopyStep title={t('app.projects.copy.how')}>
      <div className="px-5">
        <Segments label={t('app.projects.copy.how')} value={how} onChange={onHow}
          options={[['globus', t('app.projects.copy.globus')], ['laptop', t('app.projects.copy.laptop')]] as const} />
      </div>
      <p className={NOTE}>
        {sync ? t('app.projects.copy.globusNote') : t('app.projects.copy.laptopNote')}
        {!sync && files > BIG && ` ${t('app.projects.copy.big')}`}</p>
      {missing && <p className={`${NOTE} text-bad`}>{t('app.projects.copy.globusMissing', { missing })}</p>}
      {cant && <p className={`${NOTE} text-bad`}>{cant}</p>}
    </CopyStep>
  )
}

import { useCall } from '../../hooks'
import { t } from '../../i18n'
import { useGo } from '../../nav'
import type { ProjectList } from '../../types/projects'
import { EDialog } from '../e/EDialog'
import { PickDialog } from '../e/PickDialog'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'
import { startRun } from './start'

/** Run on several clusters from the Agents page: which project's jobs. */
export function RunPickDialog({ onClose }: { onClose: () => void }) {
  const go = useGo()
  const toast = useToast()
  const { data, error } = useCall<ProjectList>('projects.list')
  const projects = (data?.projects ?? []).filter((p) => p.cluster_name)
  if (!data || error || !projects.length) {
    return (
      <EDialog title={t('multirun.pick.title')} width={420} onClose={onClose}>
        <div className="px-5 pb-5 text-dim">{error ? t('multirun.pick.couldNotList', { error })
          : !data ? <Spinner /> : t('multirun.pick.none')}</div>
      </EDialog>
    )
  }
  return (
    <PickDialog title={t('multirun.pick.title')} width={480} onClose={onClose}
      options={projects.map((p) => ({ value: p.id, label: p.name, hint: `${p.cluster_name} · ${p.path}` }))}
      onPick={(id) => { const p = projects.find((x) => x.id === id); if (p) void startRun(p, go, toast) }} />
  )
}

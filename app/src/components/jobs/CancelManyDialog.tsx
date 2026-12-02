import { t, tn } from '../../i18n'
import { call } from '../../rpc'
import type { Job } from '../../types/jobs'
import { AlertDialog } from '../ui/AlertDialog'
import { useToast } from '../useToast'
import { nameList } from './format'

/** Cancel several of your jobs at once: one question naming them, then one scancel each. */
export function CancelManyDialog({ cluster, jobs, appJob, onClose, onDone }: {
  cluster: string; jobs: Job[]; appJob: string; onClose: () => void; onDone: () => void
}) {
  const toast = useToast()
  const n = jobs.length
  const node = jobs.find((j) => j.job_id === appJob && j.state === 'RUNNING')
  const confirm = () => {
    onClose()
    toast(tn('clusters.jobs.cancelMany.cancelling', n))
    Promise.allSettled(jobs.map((j) => call('jobs.cancel', { cluster, job_id: j.job_id })))
      .then((all) => {
        const failed = all.filter((r) => r.status === 'rejected').length
        toast(failed ? t('clusters.jobs.cancelMany.someFailed', { done: n - failed, n, failed })
          : tn('clusters.jobs.cancelMany.cancelled', n))
      })
      .finally(onDone)
  }
  return (
    <AlertDialog title={tn('clusters.jobs.cancelMany.title', n)} keep={t('clusters.jobs.cancelMany.keepThem')}
      act={tn('clusters.jobs.cancelMany.act', n)} onAct={confirm} onClose={onClose}>
      <p>{nameList(jobs.map((j) => j.name || t('clusters.jobs.cancelMany.jobName', { id: j.job_id })))}</p>
      <p>{t(!jobs.some((j) => j.state === 'RUNNING') ? 'clusters.jobs.cancelMany.allWaiting'
        : jobs.every((j) => j.state === 'RUNNING') ? 'clusters.jobs.cancelMany.allRunning'
          : 'clusters.jobs.cancelMany.some')}</p>
      {node && <p>{t('clusters.jobs.cancelMany.appNode', { node: node.where })}</p>}
    </AlertDialog>
  )
}

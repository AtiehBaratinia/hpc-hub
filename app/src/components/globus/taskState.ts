import { t as text } from '../../i18n'
import type { Task } from '../../types/globus'

export function state(t: Task): [string, 'ok' | 'bad' | 'warn' | 'dim'] {
  if (t.status === 'SUCCEEDED') return [text('common.done'), 'ok']
  if (t.status === 'FAILED') return [t.cancelled ? text('clusters.globus.task.cancelled') : text('clusters.globus.task.failedState'),
    t.cancelled ? 'dim' : 'bad']
  if (t.problem) return [t.problem.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), 'warn']
  if (t.status === 'INACTIVE') return [text('clusters.globus.task.paused'), 'warn']
  return [text('clusters.globus.task.running'), 'ok']
}

/** Why a transfer failed, in words: Globus' problem code, else its status line. */
export const reason = (t: Task) => {
  const said = t.problem || t.nice_status
  return said ? said.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())
    : text('clusters.globus.task.noReason')
}

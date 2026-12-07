// A stop of HPC Hub's own job whose scancel didn't go through (the connection dropped, Slurm busy): the backend's
// StopFailed (compute/slurm.py), kind "stop-failed", says "Couldn't stop job 12345. It may still be running." That
// stays on screen with Try again, which does the same stop once more, and the screen never shows it stopped
// (2026-12-07: Stop looked done while the job ran on, using SUs).
import { t } from '../i18n'
import type { CallError } from '../rpc'
import type { useToast } from './useToast'

type Toast = ReturnType<typeof useToast>

/** The job a failed stop couldn't stop, or null when the failure is another kind. */
export function stopFailedJob(e: unknown): string | null {
  const err = e as CallError | null
  return err?.kind === 'stop-failed' ? String(err.details?.job ?? '') : null
}

/** Says a failed call in a toast. A failed stop: its words, kept until closed, with Try again (again, given the
 *  job). Anything else: otherwise, else its message as before. */
export function sayStopFailed(toast: Toast, e: unknown, again: (job: string) => unknown, otherwise?: () => void) {
  const job = stopFailedJob(e)
  if (job === null) {
    if (otherwise) otherwise()
    else toast((e as Error).message)
    return
  }
  toast((e as Error).message, { kind: 'error', action: { label: t('common.retry'), run: () => { void again(job) } } })
}

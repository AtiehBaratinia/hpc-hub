// How a dead session's end is said: on its card, in its row, in the bar under it.
import { t, type TextKey } from '../../../i18n'
import type { DeadJob, KeptTab } from './types'

/** 14:02 in this computer's time; '' when not known. */
export function clock(seconds: number | undefined): string {
  if (!seconds) return ''
  return new Date(seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

type Why = 'timeout' | 'cancelled' | 'nodeFail' | 'outOfMemory' | 'preempted' | 'unknown'

/** Slurm's state for how a job ended, in our words' keys. */
export function why(state = ''): Why {
  const s = state.toUpperCase()
  if (s.startsWith('TIMEOUT') || s.startsWith('DEADLINE')) return 'timeout'
  if (s.startsWith('CANCELLED')) return 'cancelled'
  if (s.startsWith('NODE_FAIL') || s.startsWith('BOOT_FAIL')) return 'nodeFail'
  if (s.startsWith('OUT_OF_ME')) return 'outOfMemory'
  if (s.startsWith('PREEMPTED')) return 'preempted'
  return 'unknown'
}

/** "n0042 ended at 14:02: job 812345 ran out of time." */
export function goneText(k: KeptTab, job: DeadJob): string {
  const vars = { node: k.node || job.node || '', time: clock(job.end || k.ended), job: k.job }
  return t(`terminals.bringBack.why.${why(job.state)}` as TextKey, vars)
}

/** "job 812345 ended: time ran out", for the bar under the terminal. */
export function barText(k: KeptTab, job: DeadJob): string {
  return k.job ? t(`terminals.bringBack.bar.${why(job.state)}` as TextKey, { job: k.job })
    : t('terminals.bringBack.bar.noJob')
}

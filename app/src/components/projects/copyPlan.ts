import { t } from '../../i18n'
import type { CopyPlan, CopyTargets } from '../../types/projects'

export type How = 'laptop' | 'globus'

export const BIG = 5 * 1024 ** 3

export const defaultTarget = (t: CopyTargets) =>
  t.targets.find((x) => x.id === t.copy_to) ?? t.targets.find((x) => !x.same) ?? t.targets[0]

export function measureNote(planError: string, plan: CopyPlan | null): string {
  if (planError || plan?.parts_error) return t('app.projects.copy.couldNotMeasure', { error: planError || plan?.parts_error || '' })
  return plan ? t('app.projects.copy.untick') : t('app.projects.copy.measuring')
}

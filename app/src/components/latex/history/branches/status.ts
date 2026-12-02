import { t } from '../../../../i18n'
import type { GitState } from '../../../../types/history'

/** The bar's few words on the branch against origin. */
export function branchStatus(s: GitState): string {
  if (!s.upstream) return s.remotes.length ? t('latex.history.status.notOnOrigin') : t('latex.history.status.noRemote')
  if (s.ahead && s.behind) return t('latex.history.status.aheadBehind', { ahead: s.ahead, behind: s.behind })
  if (s.ahead) return t('latex.history.status.ahead', { ahead: s.ahead })
  if (s.behind) return t('latex.history.status.behind', { behind: s.behind })
  return t('latex.history.status.upToDate')
}

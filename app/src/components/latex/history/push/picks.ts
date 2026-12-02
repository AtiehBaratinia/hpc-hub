import { t } from '../../../../i18n'
import type { Pick, Spot } from '../../../../types/history'

export const spotKey = (s: Spot) => `${s.path}#${s.index}`
export function pickLabel(take: Pick['take'], theirs: string) {
  return take === 'mine' ? t('latex.history.picks.keepMine') : take === 'theirs' ? t('latex.history.picks.keepTheirs', { theirs })
    : take === 'both' ? t('latex.history.picks.keepBoth') : t('common.edit')
}

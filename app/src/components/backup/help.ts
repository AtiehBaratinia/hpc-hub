import { t } from '../../i18n'

/** Who to write to when copies don't match: the help desk the cluster publishes, if it does. */
export const helpFor = (email?: string) => email || t('clusters.backup.done.helpDesk')

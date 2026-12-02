import { t } from '../../i18n'

/** The app's name for a command group the backend names; read when shown, so it is in the current language. */
export const GROUPS: Record<string, string> = { get Slurm() { return t('clusters.permissions.groups.slurm') } }

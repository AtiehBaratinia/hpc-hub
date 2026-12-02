import { human, minutes } from '../clusters/time'
import { t, tn } from '../../i18n'
import { memText } from '../jobs/format'

// Read once when the app loads; VsCodeDialog.tsx still takes them as values (the settings page reads them as shown).
export const ASK_VS = t('terminals.tools.vscode.askEveryTime')
export const ASK_VS_SUB = t('terminals.tools.vscode.askEveryTimeNote')

/** "2 cores · 8G · 1:12:40 of 8:00:00" (squeue) in words: "2 cores · 8 GB · 1 h 13 min of 8 h". */
export function inWords(resources: string): string {
  const m = /^(\d+) cores · (\S+) · (\S+) of (\S+)$/.exec(resources)
  if (!m) return resources
  const time = (t: string) => { const n = minutes(t); return n === null ? t : human(n) }
  return tn('terminals.tools.vscode.resources', Number(m[1]), { mem: memText(m[2]), used: time(m[3]), limit: time(m[4]) })
}

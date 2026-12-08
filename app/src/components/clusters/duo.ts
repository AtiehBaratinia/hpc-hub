// How you answer Duo on a cluster (Settings): the same four ways as hpc_hub/connect/prompts.py's duo_action.
import { t } from '../../i18n'

export type DuoMethod = 'push' | 'phone' | 'sms' | 'passcode'

// label is read when shown, so it is the text of the language in use then
const option = (value: DuoMethod) => ({ value, get label() { return t(`clusters.duo.${value}`) } })
export const DUO_OPTIONS: { value: DuoMethod; readonly label: string }[] =
  (['push', 'phone', 'sms', 'passcode'] as const).map(option)

/** The saved answer as one of the four ("push2" is a second phone's push; an old saved number is a passcode). */
export function duoMethod(answer: string | undefined): DuoMethod {
  const a = (answer ?? '').trim().toLowerCase()
  for (const m of ['push', 'phone', 'sms', 'passcode'] as const) if (a.startsWith(m)) return m
  return /^\d+$/.test(a) ? 'passcode' : 'push'
}

/** What the waiting window says while Duo is on its way (text messages and passcodes ask for a code instead). */
export function duoWaiting(method: DuoMethod): { title: string; text: string } {
  return method === 'phone'
    ? { title: t('clusters.duo.callTitle'), text: t('clusters.duo.callText') }
    : { title: t('clusters.duo.pushTitle'), text: t('clusters.duo.pushText') }
}

/** Which sign-in the waiting Duo is for (2026-12-08: the owner couldn't tell a VPN push from an SSH one): "" when
 * the backend didn't say (an older one), then the window says nothing more. */
export function duoFor(method: DuoMethod, step: string | undefined): string {
  if (step !== 'vpn' && step !== 'ssh') return ''
  const call = method === 'phone'
  if (step === 'vpn') return t(call ? 'clusters.duo.forVpnCall' : 'clusters.duo.forVpnPush')
  return t(call ? 'clusters.duo.forSshCall' : 'clusters.duo.forSshPush')
}

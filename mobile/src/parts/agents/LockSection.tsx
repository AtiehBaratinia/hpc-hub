// The passcode lock on the Permissions tab: the desktop's rows, its activity window opened by the page so Android's
// Back can close it.
import { ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t, tn } from '@shared/i18n'
import type { LockConfig, LockStatus } from '@shared/types/permissions'
import { Button, ItemRow, NumberRow, Row, Section, ToggleRow } from '../../ui'

export function LockSection({ status, config, onConfig, onSetUp, onUnlock, onOff, onActivity }: {
  status: LockStatus; config: LockConfig; onConfig: (c: LockConfig) => void; onSetUp: () => void
  onUnlock: () => void; onOff: () => void; onActivity: () => void
}) {
  // "Every message" is its own choice: clearing the minutes while typing (-1) must not turn it on
  const [every, setEvery] = useState(config.minutes === 0)
  useEffect(() => { if (config.minutes >= 0) setEvery(config.minutes === 0) }, [config.minutes])
  const about = t('phone.agents.lock.about')
  if (!status.set_up) return (
    <Section title={t('phone.agents.lock.title')} note={about}>
      <ItemRow icon={ShieldCheck} label={t('phone.agents.lock.setUp')} onPress={onSetUp} />
    </Section>
  )
  const set = (part: Partial<LockConfig>) => onConfig({ ...config, ...part })
  return (
    <Section title={t('phone.agents.lock.title')} note={about}>
      {status.locked && (
        <Row label={<span className="font-semibold text-bad">{t('phone.agents.lock.locked')}</span>}
          sub={t('phone.agents.lock.checkActivity')}>
          <Button small onClick={onUnlock}>{t('phone.agents.lock.unlock')}</Button></Row>
      )}
      <ToggleRow label={t('phone.agents.lock.everyMessage')} checked={every}
        onChange={(v) => { setEvery(v); set({ minutes: v ? 0 : 10 }) }} />
      {!every && <NumberRow label={t('phone.agents.lock.lasts')} unit={t('phone.agents.lock.minUnit')} min={1} max={240}
        value={config.minutes} onChange={(minutes) => set({ minutes: minutes > 0 ? minutes : -1 })} />}
      <NumberRow label={t('phone.agents.lock.wrongAllowed')} min={1} max={10}
        unit={config.tries === 1 ? t('phone.agents.lock.codeUnit') : t('phone.agents.lock.codesUnit')}
        value={config.tries} onChange={(tries) => set({ tries })} />
      <ToggleRow label={t('phone.agents.lock.signOut')} checked={config.logout} onChange={(logout) => set({ logout })} />
      <ToggleRow label={t('phone.agents.lock.cancelJob')} checked={config.scancel}
        onChange={(scancel) => set({ scancel })} />
      <Row label={t('phone.agents.lock.activity')} opens onPress={onActivity}
        sub={tn('phone.agents.lock.openSessions', status.open)} />
      <Row label={<span className="text-bad">{t('phone.agents.lock.turnOff')}</span>} onPress={onOff} />
    </Section>
  )
}

import { ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t, tn } from '../../i18n'
import type { LockConfig, LockStatus } from '../../types/permissions'
import { EButton } from '../e/EButton'
import { ItemRow } from '../e/ItemRow'
import { NumberRow } from '../e/NumberRow'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { ToggleRow } from '../e/ToggleRow'
import { ActivityDialog } from './ActivityDialog'


export function LockSection({ status, config, onConfig, onSetUp, onUnlock, onOff }: {
  status: LockStatus; config: LockConfig; onConfig: (c: LockConfig) => void; onSetUp: () => void
  onUnlock: () => void; onOff: () => void
}) {
  const [activity, setActivity] = useState(false)
  // "Every message" is its own choice: clearing the minutes while typing (-1) must not turn it on
  const [every, setEvery] = useState(config.minutes === 0)
  useEffect(() => { if (config.minutes >= 0) setEvery(config.minutes === 0) }, [config.minutes])
  if (!status.set_up) return (
    <Section title={t('clusters.permissions.lock.title')} note={t('clusters.permissions.lock.about')}>
      <ItemRow icon={ShieldCheck} label={t('clusters.permissions.lock.setUp')} onPress={onSetUp} />
    </Section>
  )
  const set = (part: Partial<LockConfig>) => onConfig({ ...config, ...part })
  return (
    <Section title={t('clusters.permissions.lock.title')} note={t('clusters.permissions.lock.about')}>
      {status.locked && (
        <Row label={<span className="font-semibold text-bad">{t('clusters.permissions.lock.locked')}</span>}
          sub={t('clusters.permissions.lock.checkActivity')}>
          <EButton small onClick={onUnlock}>{t('clusters.permissions.lock.unlock')}</EButton></Row>
      )}
      <ToggleRow label={t('clusters.permissions.lock.everyMessage')} checked={every}
        onChange={(v) => { setEvery(v); set({ minutes: v ? 0 : 10 }) }} />
      {!every && <NumberRow label={t('clusters.permissions.lock.codeLasts')} unit={t('clusters.permissions.lock.minutes')}
        min={1} max={240} value={config.minutes}
        onChange={(minutes) => set({ minutes: minutes > 0 ? minutes : -1 })} />}
      <NumberRow label={t('clusters.permissions.lock.wrongCodes')}
        unit={config.tries === 1 ? t('clusters.permissions.lock.code') : t('clusters.permissions.lock.codes')} min={1} max={10}
        value={config.tries} onChange={(tries) => set({ tries })} />
      <ToggleRow label={t('clusters.permissions.lock.signOut')} checked={config.logout} onChange={(logout) => set({ logout })} />
      <ToggleRow label={t('clusters.permissions.lock.cancelJob')} checked={config.scancel}
        onChange={(scancel) => set({ scancel })} />
      <Row label={t('clusters.permissions.lock.activity')} opens onPress={() => setActivity(true)}
        sub={tn('clusters.permissions.lock.sessionsOpen', status.open)} />
      <Row label={<span className="text-bad">{t('clusters.permissions.lock.turnOff')}</span>} onPress={onOff} />
      {activity && <ActivityDialog status={status} onClose={() => setActivity(false)} />}
    </Section>
  )
}

// Settings, opened from the bottom of the drawer: the desktop's window, with the appearance, the clusters you use,
// staying connected in the background, which notifications to get (parts/watchPhone.ts), the monitoring bar, the
// experimental switches, About and disconnecting everything at once.
import { Power } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { SetupStatus } from '@shared/components/app/setup'
import { useClusters } from '@shared/components/clusters/store'
import { setMonitorBar } from '@shared/components/terminals/monitorBarSetting'
import { t, tn } from '@shared/i18n'
import { call } from '@shared/rpc'
import { ThemePicker } from '@shared/components/app/ThemePicker'
import { AboutDialog } from '@shared/components/app/About'
import { experimentsOf, type Preferences } from '@shared/components/app/types'
import { openReport } from '@shared/components/report/open'
import { setExperiments } from '../parts/experiments'
import { askBatteryUnrestricted, batteryUnrestricted } from '../parts/native'
import { askForNotifications, KINDS, notificationsAllowed, setPhonePrefs, usePhonePrefs } from '../parts/watchPhone'
import { BackLayer, ConfirmSheet, Dialog, Row, Section, ToggleRow, useToast } from '../ui'

export function Settings({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const { sessions } = useClusters()
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [setup, setSetup] = useState<SetupStatus | null>(null)
  const phone = usePhonePrefs()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [battery, setBattery] = useState<boolean | null>(null)  // null: not on a phone
  const [explain, setExplain] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [about, setAbout] = useState(false)
  useEffect(() => {
    call<Preferences>('preferences.get').then(setPrefs).catch((e: Error) => toast(e.message))
    call<SetupStatus>('setup.status').then(setSetup).catch(() => {})
    notificationsAllowed().then(setAllowed).catch(() => setAllowed(false))
  }, [toast])
  useEffect(() => {  // again when you come back from Android's question
    const look = () => { if (document.visibilityState === 'visible') batteryUnrestricted().then(setBattery).catch(() => {}) }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  async function save(change: Partial<Preferences>) {
    try {
      const p = await call<Preferences>('preferences.set', change)
      setPrefs(p)
      setMonitorBar(p.monitor_bar)
      setExperiments(experimentsOf(p))
    } catch (e) {
      toast((e as Error).message)
    }
  }

  function use(id: string, on: boolean) {
    if (!setup) return
    const ids = setup.choices.map((c) => c.id).filter((x) => (x === id ? on : setup.chosen.includes(x)))
    if (!ids.length) { toast(t('phone.settings.keepOne')); return }
    call<SetupStatus>('setup.choose', { ids })
      .then((s) => { setSetup(s); if ('__TAURI_INTERNALS__' in window) location.reload() })
      .catch((e: Error) => toast(e.message))
  }

  // Android asks once; after a no, only its app settings can change it
  async function allow() {
    const ok = await askForNotifications().catch(() => false)
    setAllowed(ok)
    if (ok) setPhonePrefs({ notify: true })
    else toast(t('phone.settings.notAllowed'))
  }

  const live = Object.values(sessions).filter((s) => s.state !== 'Disconnected' && s.state !== 'Error')
  function disconnectAll() {
    for (const s of live) call('clusters.disconnect', { cluster: s.id }).catch((e: Error) => toast(e.message))
  }

  return (
    <>
      <Dialog title={t('phone.settings.title')} onClose={onClose}>
        <section className="pb-1">
          <h3 className="px-5 pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">
            {t('phone.settings.appearance')}</h3>
          <div className="px-5">
            <ThemePicker value={prefs?.appearance ?? 'system'} onChange={(appearance) => save({ appearance })} />
          </div>
        </section>

        {setup && (
          <Section title={t('phone.settings.clusters')} note={t('phone.settings.clustersNote')}>
            {setup.choices.map((c) => (
              <ToggleRow key={c.id} label={c.name} checked={setup.chosen.includes(c.id)} onChange={(on) => use(c.id, on)} />
            ))}
          </Section>
        )}

        <Section title={t('phone.settings.notifications')}>
          {allowed === false
            ? <Row label={t('phone.settings.allowNotifications')} sub={t('phone.settings.allowSub')}
                onPress={() => setExplain(true)} />
            : <ToggleRow label={t('phone.settings.notifications')} checked={phone.notify}
                onChange={(notify) => setPhonePrefs({ notify })} />}
          {allowed && phone.notify && KINDS.map(([kind, label]) => (
            <ToggleRow key={kind} label={t(label)} checked={phone.kinds[kind]}
              onChange={(on) => setPhonePrefs({ kinds: { ...phone.kinds, [kind]: on } })} />
          ))}
        </Section>

        <Section title={t('phone.settings.onThePhone')}>
          {/* the battery trade-off in plain words (docs/design/android.md, "Staying connected") */}
          <ToggleRow label={t('phone.settings.stayConnected')} sub={t('phone.settings.stayConnectedSub')}
            checked={phone.keep} onChange={(keep) => setPhonePrefs({ keep, keepAsked: true })} />
          {battery !== null && phone.keep && <Row label={t('phone.settings.battery')}
            value={t(battery ? 'phone.settings.batteryOn' : 'phone.settings.batteryTurnOn')}
            sub={t('phone.settings.batterySub')}
            onPress={battery ? undefined : () => askBatteryUnrestricted().catch((e: Error) => toast(e.message))} />}
          <ToggleRow label={t('phone.settings.monitorBar')} sub={t('phone.settings.monitorBarSub')}
            checked={prefs?.monitor_bar ?? true} onChange={(on) => save({ monitor_bar: on })} />
        </Section>

        <Section title={t('phone.settings.experimental')} note={t('phone.settings.experimentalNote')}>
          <ToggleRow label={t('phone.settings.papers')} sub={t('phone.settings.papersSub')}
            checked={prefs?.experimental_papers ?? false} onChange={(on) => save({ experimental_papers: on })} />
          <ToggleRow label={t('phone.settings.skills')} sub={t('phone.settings.skillsSub')}
            checked={prefs?.experimental_skills ?? false} onChange={(on) => save({ experimental_skills: on })} />
          <ToggleRow label={t('phone.settings.scheduled')} sub={t('phone.settings.scheduledSub')}
            checked={prefs?.experimental_schedules ?? false} onChange={(on) => save({ experimental_schedules: on })} />
        </Section>

        <Section title="HPC Hub">
          <Row label={t('phone.settings.about')} opens onPress={() => setAbout(true)} />
          <Row label={t('phone.settings.report')} opens onPress={() => { onClose(); openReport({ kind: 'user' }) }} />
          {!!live.length && <Row icon={Power} danger label={t('phone.settings.disconnectAll')}
            sub={tn('phone.settings.connectedCount', live.length)}
            onPress={() => setConfirm(true)} />}
        </Section>
        <div className="h-3" />
      </Dialog>
      {about && <BackLayer onBack={() => setAbout(false)}><AboutDialog onClose={() => setAbout(false)} /></BackLayer>}
      {explain && <ConfirmSheet title={t('phone.watch.askTitle')} text={t('phone.watch.explain')}
        keep={t('phone.watch.notNow')} confirm={t('phone.watch.allow')} onConfirm={allow}
        onClose={() => setExplain(false)} />}
      {confirm && <ConfirmSheet title={t('phone.settings.disconnectAllTitle')} danger
        keep={t('phone.settings.stayConnectedKeep')} confirm={t('phone.settings.disconnectAll')}
        text={t('phone.settings.disconnectAllText')}
        onConfirm={disconnectAll} onClose={() => setConfirm(false)} />}
    </>
  )
}

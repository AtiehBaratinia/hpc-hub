import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import { EDialog } from '../e/EDialog'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { ToggleRow } from '../e/ToggleRow'
import { Select } from '../jobs/Select'
import { setDictionary } from '../chat/dictionarySetting'
import { setMonitorBar } from '../terminals/monitorBarSetting'
import { setRightClickPaste, setSelectToCopy } from '../terminals/xterm'
import { setSelectEverywhere } from './selectCopy'
import { openReport } from '../report/open'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'
import { AboutDialog } from './About'
import { ExportDialog, ImportDialog } from './BackupFileDialog'
import { UpdateRow } from './UpdateRow'
import { checkUpdates } from './updates'
import { AppearanceGroup } from './Appearance'
import { forgetProfiles, getProfiles } from './openLink'
import { PairPhoneDialog } from './PairPhoneDialog'
import { PaperAgent } from './PaperAgent'
import { needsSignIn, setupUrl, university, type SetupStatus } from './setup'
import { experimentsOf, type Experiments, type Preferences, type Profiles } from './types'

const isWindows = navigator.userAgent.includes('Windows')
const isMac = navigator.userAgent.includes('Mac OS')
const isLinux = !isWindows && !isMac && navigator.userAgent.includes('Linux') && !navigator.userAgent.includes('Android')

export function PreferencesDialog({ onClose, onExperimental, onDisconnectAndQuit, onReset }:
  { onClose: () => void; onExperimental: (e: Experiments) => void; onDisconnectAndQuit: () => void
    onReset?: (kind: 'reset' | 'uninstall') => void }) {
  const [inner, setInner] = useState<'' | 'phone' | 'about' | 'export' | 'import'>('')
  const toast = useToast()
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [found, setFound] = useState<Profiles | null>(null)
  const [setup, setSetup] = useState<SetupStatus | null>(null)
  useEffect(() => {
    call<SetupStatus>('setup.status').then(setSetup).catch(() => {})
    call<Preferences>('preferences.get').then(setPrefs).catch((e: Error) => toast(t('app.settings.couldNotLoad', { error: e.message })))
    getProfiles().then(setFound)
  }, [toast])

  const save = (changes: Partial<Preferences>) => {
    if (prefs) setPrefs({ ...prefs, ...changes })
    call<Preferences>('preferences.set', changes).then((p) => {
      setPrefs(p)
      forgetProfiles()
      if (Object.keys(changes).some((k) => k.startsWith('experimental_'))) onExperimental(experimentsOf(p))
      setSelectToCopy(p.select_to_copy)
      setRightClickPaste(p.right_click_paste)
      setSelectEverywhere(p.select_everywhere)
      setMonitorBar(p.monitor_bar)
      setDictionary(p.dictionary)
    }).catch((e: Error) => toast(t('app.settings.couldNotSave', { error: e.message })))
  }

  const profiles = found?.profiles ?? []
  const current = profiles.find((p) => p.name.toLowerCase() === prefs?.browser_profile.toLowerCase())?.name ?? ''
  const options: [string, string][] = [['', t('app.links.system')],
    ...profiles.map((p): [string, string] => [p.name, t('app.links.chrome', { profile: p.name })])]
  return (
    <EDialog title={t('app.settings.title')} onClose={onClose} width={560}>
      {!prefs || !found ? <div className="grid h-40 place-items-center"><Spinner size={24} /></div> : <>
        <AppearanceGroup value={prefs.appearance} onChange={(appearance) => save({ appearance })} />
        <Section title={t('app.settings.links')} note={t('app.settings.linksNote')}>
          <Row label={<span className="whitespace-nowrap">{t('app.settings.linksDefault')}</span>}>
            <Select label={t('app.settings.linksDefault')} value={current} options={options}
              onChange={(v) => save({ browser_profile: v })} disabled={!profiles.length} />
          </Row>
          {!profiles.length && <Row label={t('app.settings.noProfiles')} sub={t('app.settings.noProfilesNote')} />}
        </Section>
        {setup && <Section title={t('app.settings.clusters')} note={t('app.settings.clustersNote')}>
          {setup.choices.map((c) => (
            <ToggleRow key={c.id} label={c.name} sub={university(c) && !c.name.includes(university(c)) ? university(c) : undefined} checked={setup.chosen.includes(c.id)}
              onChange={(on) => {
                const ids = setup.choices.map((x) => x.id)
                  .filter((id) => id === c.id ? on : setup.chosen.includes(id))
                call<SetupStatus>('setup.choose', { ids }).then(async (s) => {
                  setSetup(s)
                  // just turned on and never signed in: its sign-in step, as in first-time setup
                  const login = on ? await call<{ ssh?: { username?: string } }>('clusters.login', { cluster: c.id })
                    .catch(() => null) : null
                  if (on && needsSignIn(login)) location.replace(setupUrl(location.href, c.id))
                  else location.reload()
                }).catch((e: Error) => toast(e.message))
              }} />
          ))}
        </Section>}
        <Section title={t('app.settings.copyPaste')}>
          <ToggleRow label={t('app.settings.selectToCopy')}
            sub={t('app.settings.selectToCopyNote')}
            checked={prefs.select_to_copy} onChange={(on) => save({ select_to_copy: on })} />
          <ToggleRow label={t('app.settings.selectEverywhere')}
            sub={t('app.settings.selectEverywhereNote')}
            checked={prefs.select_everywhere} onChange={(on) => save({ select_everywhere: on })} />
          <ToggleRow label={t('app.settings.rightClickPaste')}
            sub={t('app.settings.rightClickPasteNote')}
            checked={prefs.right_click_paste} onChange={(on) => save({ right_click_paste: on })} />
        </Section>
        {(isWindows || isMac) && <Section title={t('app.settings.vpn')}>
          <ToggleRow label={t('app.settings.ownVpn')}
            sub={t('app.settings.ownVpnNote')}
            checked={prefs.own_vpn} onChange={(on) => save({ own_vpn: on })} />
        </Section>}
        {isLinux && <Section title={t('app.settings.vpn')}>
          <ToggleRow label={t('app.settings.ownVpnLinux')}
            sub={t('app.settings.ownVpnLinuxNote')}
            checked={prefs.own_vpn} onChange={(on) => save({ own_vpn: on })} />
        </Section>}
        <Section title={t('app.settings.connections')}>
          <ToggleRow label={t('app.settings.reconnect')}
            sub={t('app.settings.reconnectNote')}
            checked={prefs.auto_reconnect !== false} onChange={(on) => save({ auto_reconnect: on })} />
        </Section>
        <Section title={t('app.settings.terminals')}>
          <ToggleRow label={t('app.settings.monitorBar')}
            sub={t('app.settings.monitorBarNote')}
            checked={prefs.monitor_bar} onChange={(on) => save({ monitor_bar: on })} />
        </Section>
        <Section title={t('app.settings.dictionary')}>
          <ToggleRow label={t('app.settings.lookUp')}
            sub={t('app.settings.lookUpNote')}
            checked={prefs.dictionary} onChange={(on) => save({ dictionary: on })} />
        </Section>
        <Section title={t('app.settings.experimental')} note={t('app.settings.experimentalNote')}>
          <ToggleRow label={t('app.settings.papers.title')} sub={t('app.settings.papersNote')}
            checked={prefs.experimental_papers} onChange={(on) => save({ experimental_papers: on })} />
          <ToggleRow label={t('app.settings.skills')} sub={t('app.settings.skillsNote')}
            checked={prefs.experimental_skills} onChange={(on) => save({ experimental_skills: on })} />
          <ToggleRow label={t('app.settings.schedules')} sub={t('app.settings.schedulesNote')}
            checked={prefs.experimental_schedules} onChange={(on) => save({ experimental_schedules: on })} />
        </Section>
        {prefs.experimental_papers && <PaperAgent />}
        <Section title={t('app.settings.hub')}>
          <Row label={t('app.pairPhone.setUpTitle')} opens onPress={() => setInner('phone')} />
          <UpdateRow onOpen={onClose} />
          <ToggleRow label={t('app.settings.beta')}
            sub={t('app.settings.betaNote')}
            checked={!!prefs.beta_updates} onChange={(on) => {
              save({ beta_updates: on })
              setTimeout(() => void checkUpdates(), 500)  // look now, on the new channel
            }} />
          <Row label={t('app.settings.about')} opens onPress={() => setInner('about')} />
          <Row label={t('app.about.report')} opens onPress={() => { onClose(); openReport({ kind: 'user' }) }} />
          <Row label={t('app.settings.disconnectQuit')} danger onPress={onDisconnectAndQuit} />
        </Section>
        <Section title={t('app.settings.backUp')} note={t('app.settings.backUpNote')}>
          <Row label={t('app.backupFile.exportTitle')} opens onPress={() => setInner('export')} />
          <Row label={t('app.backupFile.importTitle')} opens onPress={() => setInner('import')} />
        </Section>
        {onReset && <Section title={t('app.settings.startOver')}>
          <Row label={t('app.settings.reset')} sub={t('app.settings.resetNote')}
            opens danger onPress={() => onReset('reset')} />
          <Row label={t('app.settings.uninstall')} sub={t('app.settings.uninstallNote')} opens danger
            onPress={() => onReset('uninstall')} />
        </Section>}
        <div className="h-3" />
      </>}
      {inner === 'phone' && <PairPhoneDialog onClose={() => setInner('')} />}
      {inner === 'about' && <AboutDialog onClose={() => setInner('')} />}
      {inner === 'export' && <ExportDialog onClose={() => setInner('')} />}
      {inner === 'import' && <ImportDialog onClose={() => setInner('')} />}
    </EDialog>
  )
}

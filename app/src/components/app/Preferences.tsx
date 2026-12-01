import { useEffect, useState } from 'react'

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
    call<Preferences>('preferences.get').then(setPrefs).catch((e: Error) => toast(`Could not load: ${e.message}`))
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
    }).catch((e: Error) => toast(`Could not save: ${e.message}`))
  }

  const profiles = found?.profiles ?? []
  const current = profiles.find((p) => p.name.toLowerCase() === prefs?.browser_profile.toLowerCase())?.name ?? ''
  const options: [string, string][] = [['', 'System browser'],
    ...profiles.map((p): [string, string] => [p.name, `Chrome: ${p.name}`])]
  return (
    <EDialog title="Settings" onClose={onClose} width={560}>
      {!prefs || !found ? <div className="grid h-40 place-items-center"><Spinner size={24} /></div> : <>
        <AppearanceGroup value={prefs.appearance} onChange={(appearance) => save({ appearance })} />
        <Section title="Links" note="Links open in this browser. You can still pick a different one each time.">
          <Row label={<span className="whitespace-nowrap">Default for links</span>}>
            <Select label="Default for links" value={current} options={options}
              onChange={(v) => save({ browser_profile: v })} disabled={!profiles.length} />
          </Row>
          {!profiles.length && <Row label="No Chrome profiles found" sub="Install Google Chrome to pick a profile." />}
        </Section>
        {setup && <Section title="Clusters" note="Turn on the clusters you use. Hidden ones keep their settings.">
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
        <Section title="Copy and paste">
          <ToggleRow label="Select to copy in terminals"
            sub="Highlighting text in a terminal copies it."
            checked={prefs.select_to_copy} onChange={(on) => save({ select_to_copy: on })} />
          <ToggleRow label="Select to copy everywhere"
            sub="Highlighting text anywhere in HPC Hub copies it, except in text boxes."
            checked={prefs.select_everywhere} onChange={(on) => save({ select_everywhere: on })} />
          <ToggleRow label="Right-click to paste"
            sub="A right-click pastes right away. Ctrl+right-click still opens the menu."
            checked={prefs.right_click_paste} onChange={(on) => save({ right_click_paste: on })} />
        </Section>
        {(isWindows || isMac) && <Section title="VPN">
          <ToggleRow label="VPN without administrator"
            sub="Uses HPC Hub's own VPN, so nothing is installed and nothing asks for permission. Only HPC Hub's connections go through it."
            checked={prefs.own_vpn} onChange={(on) => save({ own_vpn: on })} />
        </Section>}
        {isLinux && <Section title="VPN">
          <ToggleRow label="HPC Hub's own VPN"
            sub="Stays signed in while your laptop sleeps, so you approve Duo less often. Only HPC Hub's connections go through it."
            checked={prefs.own_vpn} onChange={(on) => save({ own_vpn: on })} />
        </Section>}
        <Section title="Connections">
          <ToggleRow label="Connect again by itself"
            sub="When your laptop wakes up or the network comes back, HPC Hub reconnects on its own and keeps your job. You may need to approve Duo once."
            checked={prefs.auto_reconnect !== false} onChange={(on) => save({ auto_reconnect: on })} />
        </Section>
        <Section title="Terminals">
          <ToggleRow label="Monitoring bar"
            sub="Shows the CPU, memory and network use of the machine under each terminal."
            checked={prefs.monitor_bar} onChange={(on) => save({ monitor_bar: on })} />
        </Section>
        <Section title="Dictionary">
          <ToggleRow label="Look up words in chats"
            sub="Double-click a word in a chat to see its meaning and hear it. Only that word is sent to dictionaryapi.dev."
            checked={prefs.dictionary} onChange={(on) => save({ dictionary: on })} />
        </Section>
        <Section title="Experimental" note="These are still being built and may change or break.">
          <ToggleRow label="Papers" sub="Write LaTeX papers with version history, notes and help from an agent."
            checked={prefs.experimental_papers} onChange={(on) => save({ experimental_papers: on })} />
          <ToggleRow label="Skills" sub="Adds a Skills tab to Agents, showing what each agent knows on a cluster."
            checked={prefs.experimental_skills} onChange={(on) => save({ experimental_skills: on })} />
          <ToggleRow label="Scheduled agents" sub="Adds a Scheduled tab to Agents, where an agent can run a task on its own at set times."
            checked={prefs.experimental_schedules} onChange={(on) => save({ experimental_schedules: on })} />
        </Section>
        {prefs.experimental_papers && <PaperAgent />}
        <Section title="HPC Hub">
          <Row label="Set up the phone app" opens onPress={() => setInner('phone')} />
          <UpdateRow onOpen={onClose} />
          <ToggleRow label="Beta updates"
            sub="Get fixes as soon as they're ready, before the next release. They're less tested, so turn this off if you'd rather wait."
            checked={!!prefs.beta_updates} onChange={(on) => {
              save({ beta_updates: on })
              setTimeout(() => void checkUpdates(), 500)  // look now, on the new channel
            }} />
          <Row label="About HPC Hub" opens onPress={() => setInner('about')} />
          <Row label="Report a problem" opens onPress={() => { onClose(); openReport({ kind: 'user' }) }} />
          <Row label="Disconnect all and quit" danger onPress={onDisconnectAndQuit} />
        </Section>
        <Section title="Back up" note="Save your settings and logins in one password-protected file.">
          <Row label="Export settings and logins" opens onPress={() => setInner('export')} />
          <Row label="Import from a backup" opens onPress={() => setInner('import')} />
        </Section>
        {onReset && <Section title="Start over">
          <Row label="Reset HPC Hub" sub="Signs you out and erases saved logins, settings and data, as if HPC Hub were just installed."
            opens danger onPress={() => onReset('reset')} />
          <Row label="Uninstall HPC Hub" sub="Removes HPC Hub from this computer." opens danger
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

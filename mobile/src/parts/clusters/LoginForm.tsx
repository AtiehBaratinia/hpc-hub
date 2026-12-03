// The sign-in form on the phone: Scan from your computer on top (the desktop's Set up the phone app, see
// scanPairing.ts), then the desktop's fields in the phone's words: a username and password, or a cluster's three SSH
// key steps. Used by the Sign-in window and the first start.
import { ScanQrCode, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { AuthenticatorHelp } from '@shared/components/clusters/AuthenticatorHelp'
import { KeyHelpLink } from '@shared/components/clusters/KeyHelpLink'
import { copy } from '@shared/components/clusters/loginCopy'
import { PasswordInstead } from '@shared/components/clusters/PasswordInstead'
import type { Login } from '@shared/components/clusters/useLogin'
import { Spinner } from '@shared/components/ui/Spinner'
import { t } from '@shared/i18n'
import { secondStep, type Cluster } from '@shared/types/clusters'
import { BackLayer, Button, Dialog, Field, MainButton, Row, Section, useToast } from '../../ui'
import { pairingCode, scanPairing } from '../scanPairing'
import { KeySteps } from './KeySteps'

/** Scan the desktop's code: first this phone's one-time code to type on the desktop (the QR code is sealed with it),
 *  then the camera. Answers the button's action and the window to mount; onScanned hears the clusters signed in. */
export function useScan(onScanned: (names: string[]) => void): [() => Promise<void>, ReactNode] {
  const toast = useToast()
  const [code, setCode] = useState('')  // shown: the window is open
  const [note, setNote] = useState('')  // what the last scan said, a wrong code most of all
  const [busy, setBusy] = useState(false)
  async function open() {
    const got = await pairingCode()
    if (!got.code) { toast(got.msg); return }
    setNote('')
    setCode(got.code)
  }
  async function scan() {
    setBusy(true)
    const { msg, names } = await scanPairing()
    setBusy(false)
    if (!names.length) { setNote(msg); return }  // '' when you closed the camera
    setCode('')
    toast(msg)
    onScanned(names)
  }
  const shown = code && <Dialog title={t('phone.clusters.login.scanFromComputer')} onClose={() => setCode('')}
    actions={<MainButton icon={ScanQrCode} disabled={busy} onClick={scan}>{t('phone.clusters.login.scan')}</MainButton>}>
    <div className="flex flex-col gap-3 px-5 pb-2">
      <p className="text-dim">{t('phone.clusters.login.scanSteps')}</p>
      <p aria-label={t('phone.clusters.login.codeLabel')} className="py-2 text-center font-mono text-3xl font-semibold
        tracking-widest select-text">{code}</p>
      {note && <p className="text-sm text-bad">{note}</p>}
    </div>
  </Dialog>
  return [open, shown || null]
}

/** setup: the first start, which asks for the username only, as the desktop's setup does (2026-12-03): Connect asks
 *  for the password, with Remember my password unchecked. */
export function LoginForm({ cluster: c, login, onScanned, signedIn, onTested, setup, children }: {
  cluster: Cluster; login: Login; onScanned: (names: string[]) => void; signedIn?: boolean
  onTested?: (ok: boolean) => void; setup?: boolean; children?: ReactNode
}) {
  const saved = !!login.saved?.ssh.password
  const [scan, scanWindow] = useScan(onScanned)
  const [help, setHelp] = useState(false)
  const keys = !!c.key_page && !login.usePassword
  const instead = c.key_page && c.password_too
    ? <div className="px-5 pt-4"><PasswordInstead on={login.usePassword} onChange={login.setUsePassword} /></div> : null
  return <>
    <div className="px-5">
      <Button icon={ScanQrCode} className="w-full" onClick={scan}>{t('phone.clusters.login.scanFromComputer')}</Button>
      <p className="pt-2 text-sm text-dim">{t('phone.clusters.login.whereOnComputer')}</p>
      {scanWindow}
    </div>
    <h3 className="px-5 pt-5 pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">
      {t('phone.clusters.login.orTypeIt')}</h3>
    {keys ? <>
      <p className="px-5 pb-1 text-dim">{copy.keyIntro(c)} <KeyHelpLink cluster={c} /></p>
      <div className="px-5">
        {login.loaded ? <KeySteps cluster={c} user={login.user} onUser={login.setUser} signedIn={signedIn}
          onTested={onTested} /> : <div className="grid h-40 place-items-center"><Spinner size={24} /></div>}
      </div>
    </> : <>
      <div className="px-5">
        <Field label={c.username_label || t('phone.clusters.login.username')} value={login.user} placeholder={copy.usernameHint}
          autoCapitalize="none" autoCorrect="off" autoComplete="username"
          onChange={(e) => login.setUser(e.target.value)} />
        {!(setup && !saved) && <Field label={copy.password} type="password" value={login.password}
          autoComplete="current-password" onChange={(e) => login.setPassword(e.target.value)}
          placeholder={saved ? copy.saved : t('phone.clusters.login.askedWhenConnect')} />}
      </div>
      {setup && !saved ? <p className="px-5 pt-1 text-sm text-dim">{t('clusters.loginFields.notSavedNote')}</p>
        : saved && <p className="px-5 pt-1 text-sm text-dim">{t('phone.clusters.login.keptOnPhone')}</p>}
      {secondStep(c) && (c.code_setup ? <Section note={secondStep(c)}>
        <Row icon={ShieldCheck} label={copy.codeSetup} opens onPress={() => setHelp(true)} />
      </Section> : <p className="px-5 pt-3 text-sm text-dim">{secondStep(c)}</p>)}
    </>}
    {instead}
    {children}
    {help && <BackLayer onBack={() => setHelp(false)}><AuthenticatorHelp cluster={c}
      onClose={() => setHelp(false)} /></BackLayer>}
  </>
}

// Sign in to the community site from HPC Hub: a university email, then the 6-digit code sent to it (the site's own
// waitlist rules: .edu only, its daily code limits). The backend keeps the token in the system keyring
// (hpc_hub/core/community.py); this window only ever sees the masked email.
import { useState, type FormEvent } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import { DialogNote } from '../e/DialogNote'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { Field } from '../e/Field'
import type { CommunityStatus } from './community'

export function CommunitySignIn({ onClose, onSignedIn }:
  { onClose: () => void; onSignedIn: (s: CommunityStatus) => void }) {
  const [email, setEmail] = useState('')
  const [masked, setMasked] = useState('')  // set once a code was sent: the second step
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    setBusy(true)
    setError('')
    setNote('')
    try {
      return await work()
    } catch (e) {
      setError((e as Error).message)
      return undefined
    } finally {
      setBusy(false)
    }
  }

  const sendCode = (e?: FormEvent) => {
    e?.preventDefault()
    void run(() => call<{ masked: string }>('community.join', { email })).then((r) => { if (r) setMasked(r.masked) })
  }
  const resend = () => void run(() => call<{ masked: string }>('community.resend')).then((r) => {
    if (r) setNote(t('app.community.resent'))
  })
  const verify = (e?: FormEvent) => {
    e?.preventDefault()
    void run(() => call<CommunityStatus>('community.verify', { code })).then((s) => { if (s) onSignedIn(s) })
  }

  const step = masked ? 'code' : 'email'
  return (
    <EDialog title={t('app.community.dialogTitle')} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>{t('common.cancel')}</EButton>
      <EButton kind="primary" className="flex-1" disabled={busy || (step === 'email' ? !email.trim() : !code.trim())}
        onClick={() => (step === 'email' ? sendCode() : verify())}>
        {busy ? t('app.community.working') : step === 'email' ? t('app.community.sendCode') : t('app.community.signIn')}
      </EButton>
    </>}>
      {step === 'email' ? (
        <form className="px-5" onSubmit={sendCode}>
          <p className="pb-2">{t('app.community.emailIntro')}</p>
          <Field label={t('app.community.emailLabel')} type="email" value={email} autoFocus
            autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
          <p className="pt-1 pb-2 text-sm text-dim">{t('app.community.waitlistNote')}</p>
        </form>
      ) : (
        <form className="px-5" onSubmit={verify}>
          <p className="pb-2">{t('app.community.codeIntro', { email: masked })}</p>
          <Field label={t('app.community.codeLabel')} inputMode="numeric" value={code} autoFocus maxLength={12}
            autoComplete="one-time-code" onChange={(e) => setCode(e.target.value)} />
          <div className="flex flex-wrap gap-2 pt-2 pb-2">
            <EButton small disabled={busy} onClick={resend}>{t('app.community.resend')}</EButton>
            <EButton small kind="quiet" disabled={busy} onClick={() => { setMasked(''); setCode(''); setError('') }}>
              {t('app.community.otherEmail')}</EButton>
          </div>
        </form>
      )}
      {note && <DialogNote>{note}</DialogNote>}
      {error && <DialogNote error>{error}</DialogNote>}
    </EDialog>
  )
}

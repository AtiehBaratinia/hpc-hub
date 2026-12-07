import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { useEffect, useRef, useState } from 'react'

import { t } from '../../i18n'
import type { Question } from '../../types/clusters'
import { inTauri } from '../app/platform'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { MainButton } from '../e/MainButton'
import { noted } from '../report/recent'
import { ReportLink } from '../report/ReportLink'
import { SignInWaiting } from './SignInWaiting'

/** The app's sign-in window: opened in Tauri, answered by Questions.tsx when it reports back. */
export function WebLogin({ q, onAnswer }: { q: Question; onAnswer: (a: string | null) => void }) {
  const [status, setStatus] = useState(() => t('clusters.webLogin.status'))
  const [error, setError] = useState('')
  const opened = useRef(false)

  useEffect(() => {
    if (!inTauri || opened.current) return
    opened.current = true
    const req = { id: q.id, title: q.title ?? t('clusters.signIn.vpnTitle', { name: q.name }), login_url: q.login_url, final_url: q.final_url,
      token_cookie: q.token_cookie, error_cookie: q.error_cookie, fill: q.fill ?? null }
    invoke('sso_open', { req }).catch((e) => setError(String(e)))
  }, [q])

  useEffect(() => {
    if (!inTauri) return
    const stop = listen<{ id: string; text: string }>('sso-status', (e) => {
      if (e.payload.id === q.id) setStatus(e.payload.text)
    })
    return () => { stop.then((fn) => fn()) }
  }, [q.id])

  const cancel = () => {
    if (inTauri) invoke('sso_close', { id: q.id }).catch(noted('Could not close the sign-in window'))
    onAnswer(null)
  }
  return (
    <EDialog title={q.title ?? t('clusters.signIn.vpnTitle', { name: q.name })} onClose={cancel} width={460} actions={<>
      <EButton className={error ? 'flex-1' : ''} onClick={cancel}>{t('clusters.signIn.stop')}</EButton>
      {!error && <MainButton className="flex-1" onClick={() => inTauri && invoke('sso_show', { id: q.id })}>
        {t('clusters.webLogin.show')}</MainButton>}
    </>}>
      {error
        ? <p role="alert" className="px-5 pb-2 font-semibold text-bad">{t('clusters.webLogin.openFailed', { error })}{' '}
          <ReportLink className="ml-1 text-sm" error={t('clusters.webLogin.openFailed', { error })} /></p>
        : <SignInWaiting title={t('clusters.webLogin.title')} text={status} />}
      {!error && q.note && <p className="mt-3 px-5 text-center text-sm text-dim">{q.note}</p>}
    </EDialog>
  )
}

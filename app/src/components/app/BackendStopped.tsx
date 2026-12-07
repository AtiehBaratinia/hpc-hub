// The banner across the top of the window when the backend stopped by itself (backendGone.ts): what happened,
// Restart, and where its log is. Over every screen, the first start's too.
import { CircleAlert, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { Button } from '../ui/Button'
import { backendStopped, checkBackend, onBackendStopped, restartBackend, type Ended } from './backendGone'

export function BackendStopped({ reload }: { reload?: () => void }) {
  const [ended, setEnded] = useState<Ended | null>(backendStopped)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => onBackendStopped(setEnded), [])
  useEffect(() => { void checkBackend() }, [])
  if (!ended) return null
  const restart = () => {
    setBusy(true)
    setError('')
    restartBackend(reload).catch((e: unknown) => {
      setError(t('app.backendStopped.couldNot', { error: e instanceof Error ? e.message : String(e) }))
      setBusy(false)
    })
  }
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-[100] flex items-start gap-3 border-b border-line-strong
      bg-bad-bg px-4 py-2.5 shadow-md">
      <CircleAlert size={18} className="mt-0.5 shrink-0 text-bad" />
      <div className="min-w-0 flex-1 text-base">
        <p className="font-semibold">{t('app.backendStopped.title')}</p>
        <p>{t('app.backendStopped.text')}</p>
        {ended.log && <p className="select-text text-sm text-dim">{t('app.backendStopped.log', { folder: ended.log })}</p>}
        {error && <p className="select-text text-sm text-bad">{error}</p>}
      </div>
      <Button kind="primary" onClick={restart} disabled={busy}>
        <RotateCw size={16} className={busy ? 'animate-spin' : ''} />
        {busy ? t('app.backendStopped.restarting') : t('app.backendStopped.restart')}
      </Button>
    </div>
  )
}

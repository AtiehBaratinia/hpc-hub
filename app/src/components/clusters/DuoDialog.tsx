import { Check, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t, tx } from '../../i18n'
import { EButton } from '../e/EButton'
import { Spinner } from '../ui/Spinner'
import { duoSteps, duoWaiting, type DuoMethod, type DuoStep } from './duo'
import { copy } from './loginCopy'
import { OnTop } from '../ui/OnTop'
import type { Cluster } from '../../types/clusters'

const demoLate = new URLSearchParams(location.search).get('duoafter')  // design work: ?duoafter=0 shows it at once
const LATE = demoLate === null ? 60 : Number(demoLate)

// the step Duo waits for, in green: the app's one status color in every theme (ok-dot; ok and accent are black
// or white in the default themes); its name, VPN or SSH, tells the two pushes apart
const NOW: Record<DuoStep['key'], { text: string; ring: string }> = {
  vpn: { text: 'text-ok-dot', ring: 'border-ok-dot' },
  ssh: { text: 'text-ok-dot', ring: 'border-ok-dot' },
  node: { text: 'text-text', ring: 'border-line-strong' },
}

function Mark({ row, n }: { row: DuoStep; n: number }) {
  if (row.status === 'done') {
    return <span className="z-[1] grid size-6 place-items-center rounded-full bg-ok-dot text-window">
      <Check size={14} strokeWidth={3} /></span>
  }
  if (row.status === 'now') {
    return <span className={`z-[1] grid size-6 place-items-center rounded-full border-[1.5px] bg-raised ${NOW[row.key].ring}`}>
      <Spinner size={12} /></span>
  }
  return <span className="z-[1] grid size-6 place-items-center rounded-full border-[1.5px] border-line-strong bg-raised
    text-xs text-faint">{n}</span>
}

/** The sign-in as a checklist (design D, 2026-12-08), the step Duo waits for marked. */
function Steps({ rows }: { rows: DuoStep[] }) {
  return (
    <ol className="flex flex-col">
      {rows.map((row, i) => (
        <li key={row.key} className={`relative grid grid-cols-[24px_1fr_auto] items-center gap-3 py-2
          ${i < rows.length - 1 ? "after:absolute after:top-9 after:-bottom-2 after:left-[11.25px] after:w-[1.5px] after:bg-line-strong after:content-['']" : ''}`}>
          <Mark row={row} n={i + 1} />
          <span className="min-w-0">
            <b className={`block font-semibold ${row.status === 'now' ? NOW[row.key].text
              : row.status === 'done' ? 'text-dim' : 'text-faint'}`}>{row.title}</b>
            <span className={`block text-sm ${row.status === 'next' ? 'text-faint' : 'text-dim'}`}>{row.sub}</span>
          </span>
          <span className={`text-right text-sm ${row.status === 'now' ? NOW[row.key].text : 'text-dim'}`}>{row.side}</span>
        </li>
      ))}
    </ol>
  )
}

export function DuoDialog({ cluster, name, method = 'push', step, onCancel, onRetry }: { cluster?: Cluster
  name: string; method?: DuoMethod; step?: string; onCancel: () => void; onRetry: () => void }) {
  const say = duoWaiting(method)
  const rows = duoSteps(cluster ?? { name }, method, step)
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(start)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.floor((now - start) / 1000)
  const late = s >= LATE
  const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const buttons = (
    <div className="mt-1 flex w-full gap-2">
      <EButton className="flex-1" onClick={onCancel}>{t('clusters.signIn.stop')}</EButton>
      {late && <EButton kind="primary" className="flex-1" onClick={onRetry}>{copy.newPush}</EButton>}
    </div>
  )
  if (rows.length) {
    return (
      <OnTop>
        <div className="dialog-scrim fixed inset-0 z-40 grid place-items-center bg-scrim p-4">
          <div role="dialog" aria-label="Duo" className="dialog-in flex w-[440px] max-w-full flex-col gap-4 rounded-xl
            bg-window px-6 pt-6 pb-5 shadow-[var(--shadow-dialog)]">
            <h2 className="text-xl font-semibold">{t('clusters.duo.signingInTo', { name })}</h2>
            <Steps rows={rows} />
            <p className="text-sm text-dim">{late ? copy.duoLate : say.text}
              <span className="ml-1.5 tabular-nums text-faint">{time}</span></p>
            {buttons}
          </div>
        </div>
      </OnTop>
    )
  }
  // the backend didn't say which sign-in Duo is for (an older one): the window as it was
  return (
    <OnTop>
      <div className="dialog-scrim fixed inset-0 z-40 grid place-items-center bg-scrim p-4">
        <div role="dialog" aria-label="Duo" className="dialog-in flex w-[440px] max-w-full flex-col items-center gap-3
          rounded-xl bg-window px-6 pt-8 pb-5 text-center shadow-[var(--shadow-dialog)]">
          <Smartphone size={40} strokeWidth={1.25} className="text-dim" />
          <h2 className="mt-1 text-xl font-semibold">{say.title}</h2>
          {late
            ? <p className="text-dim">{copy.duoLate}</p>
            : <p className="text-dim">{tx('clusters.duo.isWaiting', { name: <b className="font-semibold text-text">{name}</b> })}<br />
                {say.text}</p>}
          {!late && <div className="mt-2"><Spinner size={32} /></div>}
          <p className="text-sm text-dim tabular-nums">{t('clusters.duo.waitingFor', { time })}</p>
          {buttons}
        </div>
      </div>
    </OnTop>
  )
}

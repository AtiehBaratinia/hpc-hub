// Settings' Phone page (2026-12-02, the owner's "make the phone tab better", hpc-hub-review/mockups/settings-phone.html):
// a card with the setup button, the three steps, what each saved cluster would give the phone, and how it is kept
// safe. The phone connects to the clusters by itself; this computer only hands it the logins once, by a QR code
// (PairPhoneDialog, hpc_hub/api/methods/pairing.py).
import { SquareTerminal } from 'lucide-react'

import { t, type TextKey } from '../../i18n'
import { EButton } from '../e/EButton'
import { Spinner } from '../ui/Spinner'
import { usePhoneLogins, type PhoneKind, type PhoneLogin } from './phoneLogins'

const STEPS: [TextKey, TextKey][] = [
  ['app.settings.phonePage.step1', 'app.settings.phonePage.step1Note'],
  ['app.settings.phonePage.step2', 'app.settings.phonePage.step2Note'],
  ['app.settings.phonePage.step3', 'app.settings.phonePage.step3Note'],
]

const KIND: Record<PhoneKind, { label: TextKey; look: string }> = {
  password: { label: 'app.settings.phonePage.password', look: 'bg-ok-bg text-ok' },
  key: { label: 'app.settings.phonePage.key', look: 'bg-accent-soft text-accent-text' },
  user: { label: 'app.settings.phonePage.user', look: 'bg-pill text-text' },
  nothing: { label: 'app.settings.phonePage.nothing', look: 'bg-pill text-dim' },
}

/** The sentence under a cluster: what the phone would get from it. */
function phoneNote(p: PhoneLogin): string {
  if (p.kind === 'key') return t(p.ready ? 'app.settings.phonePage.keyNote' : 'app.settings.phonePage.keyConnectNote')
  return t(`app.settings.phonePage.${p.kind}Note`)
}

const Heading = ({ text }: { text: TextKey }) =>
  <h3 className="px-5 pt-5 pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">{t(text)}</h3>

/** The page itself; logins: what usePhoneLogins gives (null while it reads them). */
export function PhonePageView({ logins, onSetUp }: { logins: PhoneLogin[] | null; onSetUp: () => void }) {
  return (
    <div>
      <div className="mx-5 mt-5 flex items-center gap-4 rounded-xl border border-line bg-inset p-4
        max-[700px]:flex-col max-[700px]:items-start">
        <div aria-hidden className="relative grid h-[92px] w-[54px] shrink-0 place-items-center rounded-xl border-2
          border-dim text-dim">
          <span className="absolute top-1.5 h-[3px] w-4 rounded-full bg-dim" />
          <SquareTerminal size={20} />
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold">{t('app.settings.phonePage.title')}</h2>
          <p className="mt-1 text-sm text-dim">{t('app.settings.phonePage.intro')}</p>
          <EButton kind="primary" className="mt-3" onClick={onSetUp}>{t('app.pairPhone.setUpTitle')}</EButton>
        </div>
      </div>

      <Heading text="app.settings.phonePage.how" />
      <ol className="grid gap-2 px-5">
        {STEPS.map(([step, note], i) => (
          <li key={step} className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold
              text-on-accent">{i + 1}</span>
            <span className="min-w-0">
              <span className="block font-medium">{t(step)}</span>
              <span className="block text-sm text-dim">{t(note)}</span>
            </span>
          </li>
        ))}
      </ol>

      <Heading text="app.settings.phonePage.gets" />
      {!logins ? <p className="flex items-center gap-2 px-5 py-2 text-sm text-dim"><Spinner size={14} />
        {t('app.pairPhone.looking')}</p>
        : !logins.length ? <p className="px-5 py-2 text-sm text-dim">{t('app.settings.phonePage.noClusters')}</p>
        : (
          <ul className="border-t border-line">
            {logins.map((p) => (
              <li key={p.cluster.id} className="flex items-center gap-3 border-b border-line px-5 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block">{p.cluster.name}</span>
                  <span className="block text-sm text-dim">{phoneNote(p)}</span>
                </span>
                <span className={`shrink-0 rounded-md px-2 py-px text-xs font-semibold whitespace-nowrap
                  ${KIND[p.kind].look}`}>{t(KIND[p.kind].label)}</span>
              </li>
            ))}
          </ul>
        )}

      <Heading text="app.settings.phonePage.safe" />
      <ul className="list-disc space-y-1 pr-5 pl-10 text-sm text-dim">
        <li>{t('app.settings.phonePage.safeQr')}</li>
        <li>{t('app.settings.phonePage.safeHides')}</li>
      </ul>
    </div>
  )
}

export function PhonePage({ onSetUp }: { onSetUp: () => void }) {
  return <PhonePageView logins={usePhoneLogins()} onSetUp={onSetUp} />
}

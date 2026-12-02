import { Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { Cluster, Logins } from '../../types/clusters'
import { shortName } from '../clusters/loginCopy'
import { useClusters } from '../clusters/store'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { IconTile } from '../ui/IconTile'
import { List } from '../ui/List'
import { Row } from '../ui/Row'
import { Spinner } from '../ui/Spinner'
import { Switch } from '../ui/Switch'
import { FIELD } from '../ui/field'
import { phoneCode } from './phoneCode'

const SHOWN = 60  // seconds: the QR code is sealed with the phone's code, and still hides soon

type Made = { svg: string; clusters: string[]; skipped: { name: string; reason: string }[]; expires: number }
type Pick = { cluster: Cluster; username: string; password: boolean; ready: boolean; note: string }

const takesKeys = (c: Cluster) => Boolean((c as Cluster & { key_login?: boolean }).key_login)

/** "Wulver", "Wulver and Yale", "Wulver, Yale and SDSC". */
const listed = (xs: string[]) => xs.length > 1
  ? t('app.pairPhone.listed', { first: xs.slice(0, -1).join(', '), last: xs[xs.length - 1] }) : xs[0] ?? ''

/** only: these clusters (a cluster card's "Connect phone"). The code the phone shows is typed first: the QR code is
 *  sealed with it (hpc_hub/core/pairing.py), so a photo of this screen alone gives nothing away. */
export function PairPhoneDialog({ only, onClose }: { only?: string[]; onClose: () => void }) {
  const { clusters, sessions } = useClusters()
  const [picks, setPicks] = useState<Pick[] | null>(null)
  const [on, setOn] = useState<Set<string>>(new Set())
  const [passwords, setPasswords] = useState(true)
  const [typed, setTyped] = useState('')  // the code on the phone
  const [made, setMade] = useState<Made | null>(null)
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {  // which clusters have a saved login, and whether each one is ready to go to the phone
    if (!clusters) return
    const wanted = clusters.filter((c) => !only || only.includes(c.id))
    Promise.all(wanted.map((c) => call<Logins>('clusters.login', { cluster: c.id })
      .then((l) => ({ c, l }), () => ({ c, l: null as Logins | null }))))
      .then((rows) => {
        const list = rows.filter((r) => r.l?.ssh.username).map(({ c, l }): Pick => {
          const keys = takesKeys(c)
          const ready = !keys || !!sessions[c.id]?.connected
          const note = keys ? (ready ? t('app.pairPhone.getsKey') : t('app.pairPhone.connectFirst'))
            : l!.ssh.password ? t('app.pairPhone.passwordSaved') : ''
          return { cluster: c, username: l!.ssh.username, password: !!l!.ssh.password, ready, note }
        })
        setPicks(list)
        setOn(new Set(list.filter((p) => p.ready).map((p) => p.cluster.id)))
      })
  }, [clusters, sessions, only?.join(',')])  // eslint-disable-line react-hooks/exhaustive-deps

  async function show() {
    const checked = phoneCode(typed)  // the phone's code first: no QR code without it
    if (checked.error !== undefined) { setError(checked.error); return }
    setBusy(true)
    setError('')
    try {
      const got = await call<Made>('pairing.make', { code: checked.code, clusters: [...on], passwords })
      setMade(got)
      setLeft(Math.min(SHOWN, got.expires - Math.floor(Date.now() / 1000)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {  // count down, then hide the code (before it expires, the phone refuses it after)
    if (!made) return
    if (left <= 0 || Date.now() / 1000 >= made.expires) { setMade(null); return }
    const t = window.setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [made, left])

  const short = (name: string) => shortName(clusters?.find((c) => c.name === name) ?? { name })
  const toggle = (id: string) => setOn((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <Dialog title={only ? t('app.pairPhone.connectTitle') : t('app.pairPhone.setUpTitle')} onClose={onClose} width={520} actions={made
      ? <Button onClick={() => setMade(null)}>{t('common.hide')}</Button>
      : <>
          <Button kind="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button kind="primary" disabled={busy || !on.size || !typed.trim()} onClick={() => void show()}>
            {busy && <Spinner size={14} />}{t('app.pairPhone.show')}</Button>
        </>}>
      {made ? (
        <div className="flex flex-col items-center gap-3 pb-2 text-center">
          <p className="text-dim">{t('app.pairPhone.scanIt', { left })}</p>
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(made.svg)}`} alt={t('app.pairPhone.qrAlt')}
            className="size-[300px] rounded-md bg-white p-3 [image-rendering:pixelated]" />
          <p className="text-sm text-dim">{t('app.pairPhone.signsIn', { clusters: listed(made.clusters.map(short)) })}</p>
          {made.skipped.map((s) => <p key={s.name} className="text-sm text-warn">{t('app.pairPhone.skipped', { name: short(s.name), reason: s.reason })}</p>)}
        </div>
      ) : (
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex items-center gap-3">
            <IconTile icon={Smartphone} />
            <p className="text-dim">{t('app.pairPhone.intro')}</p>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-dim">{t('app.pairPhone.typeCode')}</span>
            <input className={`${FIELD} font-mono tracking-wider uppercase`} value={typed} autoFocus
              placeholder="XXXXX-XXXXX" spellCheck={false} autoComplete="off" autoCapitalize="characters"
              aria-label={t('app.pairPhone.code')} maxLength={20}
              onChange={(e) => { setTyped(e.target.value); setError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !busy && on.size) void show() }} />
          </label>
          {!picks ? <p className="flex items-center gap-2 text-dim"><Spinner size={14} /> {t('app.pairPhone.looking')}</p>
            : !picks.length ? <p className="text-dim">{t('app.pairPhone.none')}</p>
            : (
              <List>
                {picks.map((p) => (
                  <Row key={p.cluster.id} title={p.cluster.name}
                    subtitle={p.note ? t('app.pairPhone.userNote', { user: p.username, note: p.note }) : p.username}
                    suffix={<Switch on={on.has(p.cluster.id)} onChange={() => toggle(p.cluster.id)}
                      disabled={!p.ready} label={t('app.pairPhone.send', { name: p.cluster.name })} />} />
                ))}
              </List>
            )}
          <List>
            <Row title={t('app.pairPhone.passwords')} subtitle={passwords ? t('app.pairPhone.signsItself')
              : t('app.pairPhone.asksEach')}
              suffix={<Switch on={passwords} onChange={setPasswords} label={t('app.pairPhone.passwords')} />} />
          </List>
          {error && <p className="text-sm text-bad">{error}</p>}
        </div>
      )}
    </Dialog>
  )
}

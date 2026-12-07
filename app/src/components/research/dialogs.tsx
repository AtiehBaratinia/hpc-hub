// The Tools sheet's dialogs: install gh and sign in to GitHub, Git's name and email, Lean and uv, and signing out
// of or uninstalling an agent. Each says what it does before it does it.
import { Check, Copy, ExternalLink, LogOut, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { t, tx } from '../../i18n'
import { call } from '../../rpc'
import type { AgentTool, DeviceCode, GhPoll, GitSuggest, Removed, Research } from '../../types/research'
import { copyText } from '../app/clipboard'
import { openLink } from '../app/openLink'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { Field } from '../e/Field'
import { BOX } from '../e/styles'
import { noted } from '../report/recent'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'
import { GoesStays, type Item } from './parts'
import { looksLikeToken, NEW_TOKEN_URL } from './words'

const Lead = ({ children }: { children: ReactNode }) => <p className="mb-3 text-md">{children}</p>
const Fine = ({ children }: { children: ReactNode }) => <p className="mt-3 text-sm text-dim">{children}</p>
const Mono = ({ children }: { children: ReactNode }) => <span className="font-mono text-[13px]">{children}</span>
const errorOf = (e: unknown) => (e instanceof Error ? e.message : String(e))
const yourChats = (n: number) => (n ? t('terminals.research.yourChatsAll', { n }) : t('terminals.research.yourChats'))

function Steps({ steps, busy = false }: { steps: ReactNode[]; busy?: boolean }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-inset text-xs font-bold">
            {busy ? <Spinner size={12} /> : i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  )
}

/** One of two choices in a radiogroup: a card with a round mark. */
function Choice({ on, title, text, onPick, onArrow, tag }:
  { on: boolean; title: string; text: string; onPick: () => void; onArrow: () => void; tag?: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick}
      onKeyDown={(e) => { if (e.key.startsWith('Arrow')) { e.preventDefault(); onArrow() } }}
      tabIndex={on ? 0 : -1}
      className={`mb-2 flex w-full gap-3 rounded-lg px-3.5 py-3 text-left ${on
        ? 'ring-2 ring-text ring-inset' : 'ring-1 ring-line-strong ring-inset hover:bg-hover'}`}>
      <span aria-hidden className={`mt-0.5 size-[18px] shrink-0 rounded-full ${on
        ? 'shadow-[inset_0_0_0_5px_var(--color-text)]' : 'shadow-[inset_0_0_0_2px_var(--color-line-strong)]'}`} />
      <span><span className="block font-semibold">{title}{tag && <span className="ml-2 rounded-md bg-accent/15 px-1.5 py-px align-[1px] text-xs font-semibold text-accent">{tag}</span>}</span>
        <span className="block text-sm text-dim">{text}</span></span>
    </button>
  )
}

/** Install gh: what happens, then the install (one call), then on to the sign-in. */
export function GhInstallDialog({ data, onClose, onDone }: { data: Research; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const arch = data.arch || t('terminals.research.ghInstall.thisComputer')
  async function install() {
    setBusy(true)
    try {
      const r = await call<{ version: string; path_added: boolean }>('tools.gh_install', { cluster: data.cluster })
      toast(r.path_added ? t('terminals.research.ghInstall.donePath', { version: r.version, cluster: data.name, path: '~/.local/bin' })
        : t('terminals.research.ghInstall.done', { version: r.version, cluster: data.name }))
      onDone()
    } catch (e) {
      toast(errorOf(e), { kind: 'error' })
      setBusy(false)
    }
  }
  return (
    <EDialog title={busy ? t('terminals.research.ghInstall.installing') : t('terminals.research.ghInstall.title', { cluster: data.name })} width={460} onClose={onClose}
      actions={<>
        <EButton className="flex-1" onClick={onClose}>{busy ? t('common.hide') : t('common.cancel')}</EButton>
        {!busy && <EButton kind="primary" className="flex-1" autoFocus onClick={install}>{t('terminals.research.sheet.install')}</EButton>}
      </>}>
      <div className="px-5">
        <Lead>{t('terminals.research.ghInstall.lead')}</Lead>
        <Steps busy={busy} steps={[
          t('terminals.research.ghInstall.step1', { arch }),
          t('terminals.research.ghInstall.step2'),
          tx('terminals.research.ghInstall.step3', { path: <Mono>~/.local/bin</Mono> }),
        ]} />
      </div>
    </EDialog>
  )
}

/** Sign in to GitHub: first what gh may use (2026-12-02, the owner: "only say use token, or gh"). A token you make
 * gets only the repositories and permissions you pick; gh's own sign-in gets all your repositories. */
export function GhSignInDialog({ data, onClose, onDone }:
  { data: Research; onClose: () => void; onDone: (user: string) => void }) {
  // gh's own sign-in first, picked and tagged Easier; a token stays the choice for less (owner, 2026-12-02)
  const [how, setHow] = useState<'token' | 'code'>('code')
  const [step, setStep] = useState<'choose' | 'token' | 'code'>('choose')
  if (step === 'token') return <GhTokenDialog data={data} onClose={onClose} onDone={onDone} />
  if (step === 'code') return <GhCodeDialog data={data} onClose={onClose} onDone={onDone} />
  const flip = () => setHow(how === 'token' ? 'code' : 'token')
  return (
    <EDialog title={t('terminals.research.ghSignIn.title', { cluster: data.name })} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>{t('common.cancel')}</EButton>
      <EButton kind="primary" className="flex-1" autoFocus onClick={() => setStep(how)}>{t('common.continue')}</EButton>
    </>}>
      <div className="px-5">
        <Lead>{t('terminals.research.ghSignIn.lead', { cluster: data.name })}</Lead>
        <div role="radiogroup" aria-label={t('terminals.research.ghSignIn.what')}>
          <Choice on={how === 'code'} onPick={() => setHow('code')} onArrow={flip} title={t('terminals.research.ghSignIn.codeTitle')}
            text={t('terminals.research.ghSignIn.codeText')} tag={t('terminals.research.ghSignIn.easier')} />
          <Choice on={how === 'token'} onPick={() => setHow('token')} onArrow={flip} title={t('terminals.research.ghSignIn.tokenTitle')}
            text={t('terminals.research.ghSignIn.tokenText')} />
        </div>
        <Fine>{t('terminals.research.ghSignIn.later')}</Fine>
      </div>
    </EDialog>
  )
}

/** A token you made on github.com: it goes straight to gh on the cluster (tools.gh_token); HPC Hub keeps no copy. */
function GhTokenDialog({ data, onClose, onDone }:
  { data: Research; onClose: () => void; onDone: (user: string) => void }) {
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ok = looksLikeToken(token)
  async function go() {
    setBusy(true)
    setError('')
    try {
      const r = await call<{ user: string }>('tools.gh_token', { cluster: data.cluster, token: token.trim() })
      setToken('')
      onDone(r.user)
    } catch (e) {
      setError(errorOf(e))
      setBusy(false)
    }
  }
  const pick = (what: string, value: string) => (
    <div className="flex justify-between gap-3 text-sm"><span className="text-dim">{what}</span><span>{value}</span></div>
  )
  return (
    <EDialog title={t('terminals.research.token.title')} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>{t('common.cancel')}</EButton>
      <EButton kind="primary" className="flex-1" disabled={!ok || busy} onClick={go}>
        {busy ? t('terminals.research.token.signingIn') : t('terminals.research.sheet.signIn')}</EButton>
    </>}>
      <div className="px-5">
        <Steps steps={[
          <div key="make" className="w-full">
            <p className="mb-2 font-semibold">{t('terminals.research.token.make')}</p>
            <EButton className="w-full" icon={ExternalLink} onClick={() => openLink(NEW_TOKEN_URL)}>
              {t('terminals.research.token.openNew')}</EButton>
            <div className="mt-2.5 flex flex-col gap-1 rounded-lg bg-inset px-3 py-2.5">
              {pick(t('terminals.research.token.repoAccess'), t('terminals.research.token.repoAccessPick'))}
              {pick(t('terminals.research.token.contents'), t('terminals.research.token.readWrite'))}
              {pick(t('terminals.research.token.pullsIssues'), t('terminals.research.token.readWriteIf'))}
              {pick(t('terminals.research.token.expires'), t('terminals.research.token.yourChoice'))}
            </div>
            <p className="mt-1.5 text-sm text-dim">{t('terminals.research.token.pickNote')}</p>
          </div>,
          <div key="paste" className="w-full">
            <Field label={t('terminals.research.token.paste')} type="password" placeholder="github_pat_..." value={token} autoFocus
              onChange={(e) => { setToken(e.target.value); setError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter' && ok && !busy) go() }} />
            <p className="text-sm text-dim">{tx('terminals.research.token.kept', { cluster: data.name, path: <Mono>~/.config/gh</Mono> })}</p>
          </div>,
        ]} />
        {error && <p role="alert" className="mt-3 text-bad">{error}</p>}
      </div>
    </EDialog>
  )
}

/** gh's own sign-in: it waits on the login node while you enter its code on github.com. */
function GhCodeDialog({ data, onClose, onDone }:
  { data: Research; onClose: () => void; onDone: (user: string) => void }) {
  const toast = useToast()
  const [code, setCode] = useState<DeviceCode | null>(null)
  const [error, setError] = useState('')
  const waiting = useRef(true)
  useEffect(() => {
    let stop = false
    let timer = 0
    const poll = async () => {
      if (stop) return
      try {
        const r = await call<GhPoll>('tools.gh_login_poll', { cluster: data.cluster })
        if (stop) return
        if (r.state === 'done') { waiting.current = false; onDone(r.user ?? ''); return }
        if (r.state === 'failed') { waiting.current = false; setError(r.message || t('terminals.research.code.notFinished')); return }
      } catch { /* quiet: rpc.ts keeps it; the next poll tries again */ }
      timer = window.setTimeout(poll, 3000)
    }
    call<DeviceCode>('tools.gh_login_start', { cluster: data.cluster })
      .then((c) => {
        if (stop) return
        setCode(c)
        copyText(c.code).catch(noted('Could not copy the GitHub code'))
        timer = window.setTimeout(poll, 3000)
      })
      .catch((e) => { waiting.current = false; setError(errorOf(e)) })
    return () => {
      stop = true
      window.clearTimeout(timer)
      if (waiting.current) call('tools.gh_login_cancel', { cluster: data.cluster })
        .catch(() => {})  // quiet: rpc.ts keeps it; the window is closing
    }
  }, [data.cluster, onDone])
  return (
    <EDialog title={t('terminals.research.code.title')} width={460} onClose={onClose}
      actions={<EButton className="flex-1" onClick={onClose}>{error ? t('common.close') : t('common.cancel')}</EButton>}>
      <div className="px-5">
        {error ? <p role="alert" className="text-bad">{error}</p> : !code
          ? <p className="flex items-center gap-2.5 text-dim"><Spinner />{t('terminals.research.code.asking')}</p>
          : <>
              <Lead>{t('terminals.research.code.lead')}</Lead>
              <div className="mb-3.5 flex items-center justify-between gap-3 rounded-lg bg-inset px-4 py-3.5">
                <span aria-label={t('terminals.research.code.spoken', { code: code.code.split('').join(' ') })}
                  className="font-mono text-[28px] leading-[34px] font-semibold tracking-[.08em] select-all">{code.code}</span>
                <EButton small icon={Copy}
                  onClick={() => copyText(code.code).then(() => toast(t('terminals.research.code.copied')), () => toast(t('common.couldNotCopy')))}>
                  {t('common.copy')}</EButton>
              </div>
              <EButton kind="primary" className="w-full" icon={ExternalLink} autoFocus onClick={() => openLink(code.url)}>
                {t('terminals.research.code.open', { url: code.url.replace(/^https:\/\//, '') })}</EButton>
              <p role="status" className="mt-3.5 flex items-center gap-2.5 text-dim"><Spinner />
                {t('terminals.research.code.waiting')}</p>
            </>}
        <Fine>{tx('terminals.research.code.kept', { cluster: data.name, path: <Mono>~/.config/gh</Mono> })}</Fine>
      </div>
    </EDialog>
  )
}

/** Git's name and email on the cluster; from GitHub (your name and its private address) when gh is signed in. */
export function GitDialog({ data, after, onClose, onDone }:
  { data: Research; after: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(data.git.name)
  const [email, setEmail] = useState(data.git.email)
  const [fromGh, setFromGh] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const signedIn = after || data.gh.signed_in
  useEffect(() => {
    if (!signedIn) return
    call<GitSuggest>('tools.git_suggest', { cluster: data.cluster }).then((s) => {
      if (!s.login) return
      setName((n) => n || s.name)
      setEmail((m) => { if (!m) setFromGh(true); return m || s.email })
    }).catch(noted('Could not read the git name and email'))
  }, [signedIn, data.cluster])
  async function save() {
    setBusy(true)
    setError('')
    try {
      await call('tools.git_identity', { cluster: data.cluster, name, email })
      toast(t('terminals.research.git.saved', { cluster: data.name }))
      onDone()
    } catch (e) {
      setError(errorOf(e))
      setBusy(false)
    }
  }
  return (
    <EDialog title={after ? t('terminals.research.git.signedIn') : t('terminals.research.gitName')} width={460} onClose={onClose}
      actions={<>
        <EButton className="flex-1" onClick={onClose}>{after ? t('terminals.research.git.later') : t('common.cancel')}</EButton>
        <EButton kind="primary" className="flex-1" disabled={busy || !name.trim() || !email.trim()} onClick={save}>
          {t('common.save')}</EButton>
      </>}>
      <div className="px-5">
        {after && <p className="mb-4 flex items-center gap-2.5 font-semibold">
          <span className="grid size-6 place-items-center rounded-full bg-ok-dot text-white"><Check size={14} /></span>
          {t('terminals.research.git.signedInOn', { cluster: data.name })}</p>}
        <Lead>{after ? t('terminals.research.git.now') : t('terminals.research.git.everyCommit', { cluster: data.name })}</Lead>
        <label className="mb-3.5 flex flex-col gap-1.5">
          <span className="font-semibold">{t('terminals.research.git.name')}</span>
          <input className={`${BOX} h-10`} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="mb-1 flex flex-col gap-1.5">
          <span className="font-semibold">{t('terminals.research.git.email')}</span>
          <input className={`${BOX} h-10`} value={email} onChange={(e) => { setEmail(e.target.value); setFromGh(false) }} />
          {fromGh && <span className="text-sm text-dim">{t('terminals.research.git.private')}</span>}
        </label>
        {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
      </div>
    </EDialog>
  )
}

// a function, so the words are read when the window shows, not once when this file loads
const installs = () => ({
  lean: { name: 'Lean', lines: [t('terminals.research.toolInstall.leanRuns'),
    tx('terminals.research.toolInstall.leanGoes', { path: <Mono>~/.elan</Mono>, bin: <Mono>~/.elan/bin</Mono> })] },
  uv: { name: 'uv', lines: [t('terminals.research.toolInstall.uvRuns'), tx('terminals.research.toolInstall.uvGoes', { path: <Mono>~/.local/bin</Mono> })] },
})

export function ToolInstallDialog({ data, tool, onClose, onInstall }:
  { data: Research; tool: 'lean' | 'uv'; onClose: () => void; onInstall: () => void }) {
  const it = installs()[tool]
  return (
    <EDialog title={t('terminals.research.toolInstall.title', { name: it.name, cluster: data.name })} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>{t('common.cancel')}</EButton>
      <EButton kind="primary" className="flex-1" autoFocus onClick={() => { onClose(); onInstall() }}>{t('terminals.research.sheet.install')}</EButton>
    </>}>
      <div className="flex flex-col gap-2 px-5">{it.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
    </EDialog>
  )
}

/** Sign out of GitHub (gh) or an agent: only the sign-in goes. */
export function SignOutDialog({ data, agent, onClose, onDone }:
  { data: Research; agent: AgentTool | null; onClose: () => void; onDone: (text: string) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const name = agent ? agent.name : 'GitHub'
  const how = !agent ? tx('terminals.research.signOut.runs', { command: <Mono>gh auth logout</Mono>, name: 'GitHub CLI' })
    : agent.layout.logout ? tx('terminals.research.signOut.runs', { command: <Mono>{agent.layout.logout}</Mono>, name: agent.name })
      : t('terminals.research.signOut.deletes', { name: agent.name })
  const goes: Item[] = agent ? [[t('terminals.research.yourSignIn'), agent.layout.signin]]
    : [[t('terminals.research.yourSignIn'), [t('terminals.research.signOut.ghSignInAt', { path: '~/.config/gh/hosts.yml' })]]]
  const stays: Item[] = agent
    ? [[t('terminals.research.program'), agent.layout.program.slice(0, 1)],
       [yourChats(agent.chats), [agent.layout.chats], true],
       [t('terminals.research.settings'), [agent.layout.stays]]]
    : [[t('terminals.research.signOut.ghProgram'), [data.gh.path || '~/.local/bin/gh']], [t('terminals.research.gitName'), ['~/.gitconfig']],
       [t('terminals.research.signOut.repos'), [t('terminals.research.signOut.reposStay')]]]
  async function go() {
    setBusy(true)
    try {
      if (agent) await call<Removed>('tools.agent_signout', { cluster: data.cluster, agent: agent.id })
      else await call('tools.gh_signout', { cluster: data.cluster })
      onDone(agent ? t('terminals.research.signOut.doneAgent', { name, cluster: data.name }) : t('terminals.research.signOut.doneGh', { name, cluster: data.name }))
    } catch (e) {
      toast(errorOf(e), { kind: 'error' })
      setBusy(false)
    }
  }
  return (
    <EDialog title={t('terminals.research.signOut.title', { name, cluster: data.name })} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" autoFocus onClick={onClose}>{t('terminals.research.signOut.stay')}</EButton>
      <EButton kind="danger" className="flex-1" disabled={busy} onClick={go}>{busy ? t('terminals.research.signOut.signingOut') : t('terminals.research.signOut.signOut')}</EButton>
    </>}>
      <div className="px-5">
        <Lead>{tx('terminals.research.signOut.lead', { how, who: agent ? agent.name : 'gh' })}</Lead>
        <GoesStays goes={goes} stays={stays} goesIcon={LogOut} />
        {agent && <Fine>{t('terminals.research.signOut.tabs', { name: agent.name })}</Fine>}
      </div>
    </EDialog>
  )
}

/** Uninstall an agent: the program, or the program and its sign-in. Never its chats. */
export function UninstallDialog({ data, agent, onClose, onDone }:
  { data: Research; agent: AgentTool; onClose: () => void; onDone: (text: string) => void }) {
  const toast = useToast()
  const [signin, setSignin] = useState(false)
  const [busy, setBusy] = useState(false)
  const L = agent.layout
  const signIn: Item = [t('terminals.research.agentSignIn', { name: agent.name }), L.signin]
  const goes: Item[] = [[t('terminals.research.program'), L.program], ...(signin ? [signIn] : [])]
  const stays: Item[] = [[yourChats(agent.chats), [L.chats], true], ...(signin ? [] : [signIn]), [t('terminals.research.settings'), [L.stays]]]
  async function go() {
    setBusy(true)
    try {
      const r = await call<Removed>('tools.agent_uninstall', { cluster: data.cluster, agent: agent.id, signin })
      const done = t(signin ? 'terminals.research.uninstall.doneSignedOut' : 'terminals.research.uninstall.done', { name: agent.name, cluster: data.name })
      onDone(r.kept.length ? `${done} ${t('terminals.research.uninstall.kept', { paths: r.kept.join(', '), name: agent.name })}` : done)
    } catch (e) {
      toast(errorOf(e), { kind: 'error' })
      setBusy(false)
    }
  }
  const choice = (value: boolean, title: string, text: string) => (
    <Choice key={String(value)} on={signin === value} title={title} text={text} onPick={() => setSignin(value)}
      onArrow={() => setSignin(!signin)} />
  )
  return (
    <EDialog title={t('terminals.research.uninstall.title', { name: agent.name, cluster: data.name })} width={560} onClose={onClose} actions={<>
      <EButton className="flex-1" autoFocus onClick={onClose}>{t('terminals.research.uninstall.keep', { name: agent.name })}</EButton>
      <EButton kind="danger" className="flex-1" disabled={busy} onClick={go}>{busy ? t('terminals.research.uninstall.uninstalling') : t('terminals.research.uninstall.uninstall')}</EButton>
    </>}>
      <div className="px-5">
        <div role="radiogroup" aria-label={t('terminals.research.uninstall.what')}>
          {choice(false, t('terminals.research.uninstall.programOnly'), t('terminals.research.uninstall.programOnlyText'))}
          {choice(true, t('terminals.research.uninstall.andSignIn'), t('terminals.research.uninstall.andSignInText', { name: agent.name, cluster: data.name }))}
        </div>
        <div className="mt-3"><GoesStays goes={goes} stays={stays} goesIcon={Trash2} /></div>
        <Fine>{t('terminals.research.uninstall.fine', { name: agent.name })}</Fine>
      </div>
    </EDialog>
  )
}

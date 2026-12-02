// The Tools sheet's dialogs: install gh and sign in to GitHub, Git's name and email, Lean and uv, and signing out
// of or uninstalling an agent. Each says what it does before it does it.
import { Check, Copy, ExternalLink, LogOut, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { call } from '../../rpc'
import type { AgentTool, DeviceCode, GhPoll, GitSuggest, Removed, Research } from '../../types/research'
import { copyText } from '../app/clipboard'
import { openLink } from '../app/openLink'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { Field } from '../e/Field'
import { BOX } from '../e/styles'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'
import { GoesStays, type Item } from './parts'
import { looksLikeToken, NEW_TOKEN_URL } from './words'

const Lead = ({ children }: { children: ReactNode }) => <p className="mb-3 text-md">{children}</p>
const Fine = ({ children }: { children: ReactNode }) => <p className="mt-3 text-sm text-dim">{children}</p>
const Mono = ({ children }: { children: ReactNode }) => <span className="font-mono text-[13px]">{children}</span>
const errorOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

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
function Choice({ on, title, text, onPick, onArrow }:
  { on: boolean; title: string; text: string; onPick: () => void; onArrow: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick}
      onKeyDown={(e) => { if (e.key.startsWith('Arrow')) { e.preventDefault(); onArrow() } }}
      tabIndex={on ? 0 : -1}
      className={`mb-2 flex w-full gap-3 rounded-lg px-3.5 py-3 text-left ${on
        ? 'ring-2 ring-text ring-inset' : 'ring-1 ring-line-strong ring-inset hover:bg-hover'}`}>
      <span aria-hidden className={`mt-0.5 size-[18px] shrink-0 rounded-full ${on
        ? 'shadow-[inset_0_0_0_5px_var(--color-text)]' : 'shadow-[inset_0_0_0_2px_var(--color-line-strong)]'}`} />
      <span><span className="block font-semibold">{title}</span><span className="block text-sm text-dim">{text}</span></span>
    </button>
  )
}

/** Install gh: what happens, then the install (one call), then on to the sign-in. */
export function GhInstallDialog({ data, onClose, onDone }: { data: Research; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const arch = data.arch || 'this computer'
  async function install() {
    setBusy(true)
    try {
      const r = await call<{ version: string; path_added: boolean }>('tools.gh_install', { cluster: data.cluster })
      toast(`gh ${r.version} is installed on ${data.name}${r.path_added ? '. ~/.local/bin is now on your PATH' : ''}`)
      onDone()
    } catch (e) {
      toast(errorOf(e), { kind: 'error' })
      setBusy(false)
    }
  }
  return (
    <EDialog title={busy ? 'Installing GitHub CLI' : `Install GitHub CLI on ${data.name}?`} width={460} onClose={onClose}
      actions={<>
        <EButton className="flex-1" onClick={onClose}>{busy ? 'Hide' : 'Cancel'}</EButton>
        {!busy && <EButton kind="primary" className="flex-1" autoFocus onClick={install}>Install</EButton>}
      </>}>
      <div className="px-5">
        <Lead>gh lets you and your agents work with GitHub: clone, push, open pull requests.</Lead>
        <Steps busy={busy} steps={[
          <>HPC Hub downloads the newest gh for Linux ({arch}) from GitHub&apos;s own releases page.</>,
          <>It checks the download against the checksum file GitHub publishes, and stops if they differ.</>,
          <>gh goes in <Mono>~/.local/bin</Mono>. Then you sign in to GitHub.</>,
        ]} />
      </div>
    </EDialog>
  )
}

/** Sign in to GitHub: first what gh may use (2026-12-02, the owner: "only say use token, or gh"). A token you make
 * gets only the repositories and permissions you pick; gh's own sign-in gets all your repositories. */
export function GhSignInDialog({ data, onClose, onDone }:
  { data: Research; onClose: () => void; onDone: (user: string) => void }) {
  const [how, setHow] = useState<'token' | 'code'>('token')
  const [step, setStep] = useState<'choose' | 'token' | 'code'>('choose')
  if (step === 'token') return <GhTokenDialog data={data} onClose={onClose} onDone={onDone} />
  if (step === 'code') return <GhCodeDialog data={data} onClose={onClose} onDone={onDone} />
  const flip = () => setHow(how === 'token' ? 'code' : 'token')
  return (
    <EDialog title={`Sign in to GitHub on ${data.name}`} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>Cancel</EButton>
      <EButton kind="primary" className="flex-1" autoFocus onClick={() => setStep(how)}>Continue</EButton>
    </>}>
      <div className="px-5">
        <Lead>What may gh use on {data.name}?</Lead>
        <div role="radiogroup" aria-label="What gh may use">
          <Choice on={how === 'token'} onPick={() => setHow('token')} onArrow={flip} title="Only what you choose"
            text="You make a token on GitHub: which repositories, what gh may do with them, and when it expires." />
          <Choice on={how === 'code'} onPick={() => setHow('code')} onArrow={flip} title="Everything gh asks for"
            text="Sign in with a code. gh gets all your repositories, read access to your organizations, and gists." />
        </div>
        <Fine>You can change this later: sign out of GitHub and sign in again.</Fine>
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
    <EDialog title="Sign in with your own token" width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>Cancel</EButton>
      <EButton kind="primary" className="flex-1" disabled={!ok || busy} onClick={go}>
        {busy ? 'Signing in…' : 'Sign in'}</EButton>
    </>}>
      <div className="px-5">
        <Steps steps={[
          <div key="make" className="w-full">
            <p className="mb-2 font-semibold">Make a token on GitHub</p>
            <EButton className="w-full" icon={ExternalLink} onClick={() => openLink(NEW_TOKEN_URL)}>
              Open github.com: new token</EButton>
            <div className="mt-2.5 flex flex-col gap-1 rounded-lg bg-inset px-3 py-2.5">
              {pick('Repository access', 'Only select repositories')}
              {pick('Contents', 'Read and write')}
              {pick('Pull requests, Issues', 'Read and write, if you want them')}
              {pick('Expires', 'Your choice')}
            </div>
            <p className="mt-1.5 text-sm text-dim">Pick the repositories gh may use, and only the permissions you want.
              A repository in an organization: set Resource owner to it.</p>
          </div>,
          <div key="paste" className="w-full">
            <Field label="Paste the token" type="password" placeholder="github_pat_..." value={token} autoFocus
              onChange={(e) => { setToken(e.target.value); setError('') }}
              onKeyDown={(e) => { if (e.key === 'Enter' && ok && !busy) go() }} />
            <p className="text-sm text-dim">It goes straight to gh on {data.name} and is kept there, in{' '}
              <Mono>~/.config/gh</Mono>. HPC Hub doesn&apos;t save it.</p>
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
        if (r.state === 'failed') { waiting.current = false; setError(r.message || 'The sign-in did not finish'); return }
      } catch { /* the next poll tries again */ }
      timer = window.setTimeout(poll, 3000)
    }
    call<DeviceCode>('tools.gh_login_start', { cluster: data.cluster })
      .then((c) => {
        if (stop) return
        setCode(c)
        copyText(c.code).catch(() => {})
        timer = window.setTimeout(poll, 3000)
      })
      .catch((e) => { waiting.current = false; setError(errorOf(e)) })
    return () => {
      stop = true
      window.clearTimeout(timer)
      if (waiting.current) call('tools.gh_login_cancel', { cluster: data.cluster }).catch(() => {})
    }
  }, [data.cluster, onDone])
  return (
    <EDialog title="Sign in to GitHub" width={460} onClose={onClose}
      actions={<EButton className="flex-1" onClick={onClose}>{error ? 'Close' : 'Cancel'}</EButton>}>
      <div className="px-5">
        {error ? <p role="alert" className="text-bad">{error}</p> : !code
          ? <p className="flex items-center gap-2.5 text-dim"><Spinner />Asking GitHub for a code…</p>
          : <>
              <Lead>Open GitHub&apos;s sign-in page and enter this code.</Lead>
              <div className="mb-3.5 flex items-center justify-between gap-3 rounded-lg bg-inset px-4 py-3.5">
                <span aria-label={`Code ${code.code.split('').join(' ')}`}
                  className="font-mono text-[28px] leading-[34px] font-semibold tracking-[.08em] select-all">{code.code}</span>
                <EButton small icon={Copy}
                  onClick={() => copyText(code.code).then(() => toast('Code copied'), () => toast('Could not copy'))}>
                  Copy</EButton>
              </div>
              <EButton kind="primary" className="w-full" icon={ExternalLink} autoFocus onClick={() => openLink(code.url)}>
                Open {code.url.replace(/^https:\/\//, '')}</EButton>
              <p role="status" className="mt-3.5 flex items-center gap-2.5 text-dim"><Spinner />
                Waiting for you to finish in the browser.</p>
            </>}
        <Fine>gh keeps your sign-in on {data.name}, in <Mono>~/.config/gh</Mono>. HPC Hub never sees your password or
          token. The code works for 15 minutes.</Fine>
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
    }).catch(() => {})
  }, [signedIn, data.cluster])
  async function save() {
    setBusy(true)
    setError('')
    try {
      await call('tools.git_identity', { cluster: data.cluster, name, email })
      toast(`Git name and email saved on ${data.name}`)
      onDone()
    } catch (e) {
      setError(errorOf(e))
      setBusy(false)
    }
  }
  return (
    <EDialog title={after ? 'Signed in to GitHub' : 'Git name and email'} width={460} onClose={onClose}
      actions={<>
        <EButton className="flex-1" onClick={onClose}>{after ? 'Skip' : 'Cancel'}</EButton>
        <EButton kind="primary" className="flex-1" disabled={busy || !name.trim() || !email.trim()} onClick={save}>
          Save</EButton>
      </>}>
      <div className="px-5">
        {after && <p className="mb-4 flex items-center gap-2.5 font-semibold">
          <span className="grid size-6 place-items-center rounded-full bg-ok-dot text-white"><Check size={14} /></span>
          Signed in to GitHub on {data.name}</p>}
        <Lead>{after ? 'Now your Git name and email, so your commits show as yours.'
          : `Git puts these on every commit you and your agents make on ${data.name}.`}</Lead>
        <label className="mb-3.5 flex flex-col gap-1.5">
          <span className="font-semibold">Name</span>
          <input className={`${BOX} h-10`} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="mb-1 flex flex-col gap-1.5">
          <span className="font-semibold">Email</span>
          <input className={`${BOX} h-10`} value={email} onChange={(e) => { setEmail(e.target.value); setFromGh(false) }} />
          {fromGh && <span className="text-sm text-dim">GitHub&apos;s private address for you. Commits link to your
            account without showing your real email. Type another if you like.</span>}
        </label>
        {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
      </div>
    </EDialog>
  )
}

const INSTALLS = {
  lean: { name: 'Lean', lines: [<>HPC Hub runs elan, Lean&apos;s official installer, in a terminal tab so you can
    watch it.</>, <>elan and Lean go in <Mono>~/.elan</Mono>. elan adds <Mono>~/.elan/bin</Mono> to your PATH.</>] },
  uv: { name: 'uv', lines: [<>HPC Hub runs Astral&apos;s official uv installer in a terminal tab so you can watch
    it.</>, <>uv goes in <Mono>~/.local/bin</Mono>.</>] },
}

export function ToolInstallDialog({ data, tool, onClose, onInstall }:
  { data: Research; tool: 'lean' | 'uv'; onClose: () => void; onInstall: () => void }) {
  const t = INSTALLS[tool]
  return (
    <EDialog title={`Install ${t.name} on ${data.name}?`} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" onClick={onClose}>Cancel</EButton>
      <EButton kind="primary" className="flex-1" autoFocus onClick={() => { onClose(); onInstall() }}>Install</EButton>
    </>}>
      <div className="flex flex-col gap-2 px-5">{t.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
    </EDialog>
  )
}

/** Sign out of GitHub (gh) or an agent: only the sign-in goes. */
export function SignOutDialog({ data, agent, onClose, onDone }:
  { data: Research; agent: AgentTool | null; onClose: () => void; onDone: (text: string) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const name = agent ? agent.name : 'GitHub'
  const how = !agent ? <>HPC Hub runs <Mono>gh auth logout</Mono>, GitHub CLI&apos;s own sign-out.</>
    : agent.layout.logout ? <>HPC Hub runs <Mono>{agent.layout.logout}</Mono>, {agent.name}&apos;s own sign-out.</>
      : <>HPC Hub deletes {agent.name}&apos;s sign-in file.</>
  const goes: Item[] = agent ? [['Your sign-in', agent.layout.signin]]
    : [['Your sign-in', ['your github.com sign-in in ~/.config/gh/hosts.yml']]]
  const stays: Item[] = agent
    ? [['The program', agent.layout.program.slice(0, 1)],
       [`Your chats${agent.chats ? `: all ${agent.chats}` : ''}`, [agent.layout.chats]],
       ['Settings and history', [agent.layout.stays]]]
    : [['The gh program', [data.gh.path || '~/.local/bin/gh']], ['Your Git name and email', ['~/.gitconfig']],
       ['Your repositories', ['nothing in them changes']]]
  async function go() {
    setBusy(true)
    try {
      if (agent) await call<Removed>('tools.agent_signout', { cluster: data.cluster, agent: agent.id })
      else await call('tools.gh_signout', { cluster: data.cluster })
      onDone(`Signed out of ${name} on ${data.name}. ${agent ? 'The program and your chats are still there.'
        : 'gh stays installed.'}`)
    } catch (e) {
      toast(errorOf(e), { kind: 'error' })
      setBusy(false)
    }
  }
  return (
    <EDialog title={`Sign out of ${name} on ${data.name}?`} width={460} onClose={onClose} actions={<>
      <EButton className="flex-1" autoFocus onClick={onClose}>Stay signed in</EButton>
      <EButton kind="danger" className="flex-1" disabled={busy} onClick={go}>{busy ? 'Signing out…' : 'Sign out'}</EButton>
    </>}>
      <div className="px-5">
        <Lead>{how} Only the sign-in goes. Next time, {agent ? agent.name : 'gh'} asks you to sign in again.</Lead>
        <GoesStays goes={goes} stays={stays} goesIcon={LogOut} />
        {agent && <Fine>{agent.name} tabs already open keep working until you close them.</Fine>}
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
  const goes: Item[] = [['The program', L.program], ...(signin ? [[`Your ${agent.name} sign-in`, L.signin] as Item] : [])]
  const stays: Item[] = [[`Your chats${agent.chats ? `: all ${agent.chats}` : ''}`, [L.chats]],
    ...(signin ? [] : [[`Your ${agent.name} sign-in`, L.signin] as Item]), ['Settings and history', [L.stays]]]
  async function go() {
    setBusy(true)
    try {
      const r = await call<Removed>('tools.agent_uninstall', { cluster: data.cluster, agent: agent.id, signin })
      const kept = r.kept.length ? ` ${r.kept.join(', ')} is not ${agent.name}'s own copy, so it stays.` : ''
      onDone(`${agent.name} is uninstalled from ${data.name}${signin ? ' and signed out' : ''}. Your chats are still there.${kept}`)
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
    <EDialog title={`Uninstall ${agent.name} from ${data.name}?`} width={560} onClose={onClose} actions={<>
      <EButton className="flex-1" autoFocus onClick={onClose}>Keep {agent.name}</EButton>
      <EButton kind="danger" className="flex-1" disabled={busy} onClick={go}>{busy ? 'Uninstalling…' : 'Uninstall'}</EButton>
    </>}>
      <div className="px-5">
        <div role="radiogroup" aria-label="What to remove">
          {choice(false, 'Remove the program', 'You stay signed in. Install it again any time and it just works.')}
          {choice(true, 'Remove the program and its sign-in',
            `${agent.name} on ${data.name} forgets your account. Next time it asks you to sign in.`)}
        </div>
        <div className="mt-3"><GoesStays goes={goes} stays={stays} goesIcon={Trash2} /></div>
        <Fine>HPC Hub first stops {agent.name}&apos;s background server, if it has one. Tabs already open keep working
          until you close them. Your chats still show in HPC Hub&apos;s chat list.</Fine>
      </div>
    </EDialog>
  )
}

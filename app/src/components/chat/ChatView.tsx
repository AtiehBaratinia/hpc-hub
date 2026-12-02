// The Chat view of a Claude or ChatGPT tab: the conversation, the tool cards, what the agent asks, and a box to write
// to it. The terminal stays underneath, untouched; this only reads the agent's file and types into its session.
// What differs between agents (its name, its / commands, Claude's model and mode switches) is in agents.ts.
// phone: the Android app's layout (mobile/src/parts/terminal/TerminalPane.tsx): full width, big taps, nothing that
// shows only on hover, the Model and Effort lists as panels from the bottom, Stop beside Send. The phone has no
// terminal (2026-12-01 owner: "the terminal is very hard to use"), so nothing there leads into one: a menu of the
// agent's own is closed with Esc, and a / command that opens one is left for the computer.
import { ArrowDown, Brain, Check, ChevronDown, Copy, FileText, ListTodo, Pencil, Search, Square, SquareTerminal, Wrench } from 'lucide-react'
import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { useGo } from '../../nav'
import { copyText } from '../app/clipboard'
import { ContextMenu, type MenuItem } from '../files/ContextMenu'
import { chatMenu } from './chatMenu'
import { openLink } from '../app/openLink'
import { splitHits } from '../reader/hits'
import { TextFind } from '../reader/TextFind'
import { useToast } from '../useToast'
import { call } from '../../rpc'
import { codexSlug, effortChoices, effortLine, effortValue, modelChoices, modelLine, type CodexModel } from './codexModels'
import type { Tab } from '../terminals/tabs'
import { chatAgentOf, CHAT_AGENTS } from './agents'
import { arrive, rises, type Arrivals } from './arrivals'
import { isEcho, loadDraft, saveDraft, type Sent } from './draft'
import { blocks, EFFORTS, gaveBack, hookBlocked, inline, isHookNote, items, MODELS, MODES, modelFamily, needsTerminal, sameItem, starting, toolHolds, type Item, type Mode, type Piece } from './model'
import { pend, pendingNote, pends, settle, type Pending } from './pending'
import { openSpot } from './openSpot'
import type { Spot } from './paths'
import { TeX } from './TeX'
import { useChat } from './useChat'
import { useDictionary } from './dictionarySetting'
import { WordCard, type WordPick } from './WordCard'
import { wordUnder } from './words'

type Tool = Extract<Item, { kind: 'tool' }>

/** Less motion asked for: scrollTo's own smooth ignores the CSS that turns smooth scrolling off. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Ctrl+F: what you look for, marked wherever the chat draws text (never by changing the page afterwards)
const Find = createContext('')
// a path in a reply, clicked: opens in Code on the chat's cluster, from the chat's folder
const Open = createContext<(s: Spot) => void>(() => {})
// the agent's name, for what the chat says ("Copy ChatGPT's reply")
const Who = createContext('Claude')
// on a phone: the phone's layout, and Android's Back for what opens over the chat
const Phone = createContext(false)
/** Android's Back closes what is open (the phone's useBackLayer). */
export type UseBack = (onBack: () => void, active: boolean) => void
const noBack: UseBack = () => {}
const Back = createContext<UseBack>(noBack)

/** Text with what you look for marked. */
function Hl({ text }: { text: string }) {
  const q = useContext(Find)
  if (!q) return <>{text}</>
  return <>{splitHits(text, q).map((part, k) => k % 2
    ? <mark key={k} className="chat-hit rounded-[2px] bg-[rgb(229_165_10/0.4)] text-inherit data-[on]:bg-[rgb(230_97_0/0.6)]">{part}</mark>
    : part)}</>
}

/** **bold** and `code` in a line of text (always as text, never as HTML). */
function Inline({ text }: { text: string }) {
  const open = useContext(Open)
  return <>{inline(text).map((p, j) => p.bold ? <b key={j}>{piece(p, j)}</b> : piece(p, j))}</>

  function piece(p: Piece, j: number) {
    return p.kind === 'path'
    ? <a key={j} href="#" title={`Open ${p.spot.path} in Code`} data-spot={JSON.stringify(p.spot)}
        onClick={(e) => { e.preventDefault(); open(p.spot) }}
        className="text-accent-text decoration-1 underline-offset-2 hover:underline [overflow-wrap:anywhere]">
        {p.code ? <code className="rounded bg-inset px-1 font-mono text-[13px]"><Hl text={p.text} /></code> : <Hl text={p.text} />}</a>
    : p.kind === 'link'
    ? <a key={j} href={p.url} title={p.url} data-url={p.url} onClick={(e) => { e.preventDefault(); void openLink(p.url) }}
        className="text-accent-text underline decoration-1 underline-offset-2 hover:decoration-2 [overflow-wrap:anywhere]"><Hl text={p.text} /></a>
    : p.kind === 'bold'
    ? <b key={j}><Hl text={p.text} /></b>
    : p.kind === 'math' ? <TeX key={j} tex={p.text} />
    : p.kind === 'code' ? <code key={j} className="rounded bg-inset px-1 font-mono text-[13px]"><Hl text={p.text} /></code>
      : <span key={j}><Hl text={p.text} /></span>
  }
}

/** A small Copy button, shown when you point at what it copies (on a phone, always there, under the reply). */
function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const toast = useToast()
  const phone = useContext(Phone)
  return (
    <button aria-label={label} title={label} onClick={() => copyText(text).then(() => toast('Copied')).catch((e: Error) => toast(e.message))}
      className={phone ? '-ml-2 flex h-9 items-center gap-1.5 self-start rounded-md px-2 text-sm text-dim active:bg-pressed'
        : `absolute top-1.5 right-1.5 hidden items-center gap-1 rounded-md border border-line-strong bg-window px-2 py-0.5
        text-xs text-dim group-hover:flex hover:text-text`}>
      <Copy size={phone ? 14 : 12} />Copy</button>
  )
}

// memo: the chat is drawn again with every read (1.5 s) and every key typed in the box; a reply that didn't change
// isn't read into blocks again
const Prose = memo(function Prose({ text, rise }: { text: string; rise: string }) {
  const who = useContext(Who)
  const phone = useContext(Phone)
  const parts = useMemo(() => blocks(text), [text])
  const copy = <CopyButton text={text} label={`Copy ${who}'s reply`} />
  return (
    <div className={`group relative flex flex-col gap-2 ${phone ? '' : 'pr-16 '}leading-[1.6]${rise}`}>
      {!phone && copy}
      {parts.map((b, i) => b.code
        ? <div key={i} className="group/code relative">
            <pre className="m-0 overflow-x-auto rounded-lg bg-inset px-3 py-2 font-mono text-[13px]"><Hl text={b.text} /></pre>
            <button aria-label="Copy the code" title="Copy the code" onClick={() => void copyText(b.text)}
              className={`absolute top-1.5 right-1.5 rounded-md border border-line-strong bg-window text-xs text-dim ${phone
                ? 'h-8 px-2.5 active:bg-pressed' : 'hidden px-2 py-0.5 group-hover/code:block hover:text-text'}`}>Copy</button>
          </div>
        : b.table
          ? <div key={i} className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full border-collapse text-sm">
                <thead><tr>{b.table.head.map((c, j) => (
                  <th key={j} className="border-b border-line bg-inset px-3 py-1.5 text-left font-semibold"><Inline text={c} /></th>))}</tr></thead>
                <tbody>{b.table.rows.map((r, k) => (
                  <tr key={k} className="border-b border-line last:border-b-0">{r.map((c, j) => (
                    <td key={j} className="px-3 py-1.5 align-top"><Inline text={c} /></td>))}</tr>))}</tbody>
              </table>
            </div>
          : b.math ? <TeX key={i} tex={b.text} display />
          : b.heading
            ? <div key={i} className={`font-semibold ${b.heading <= 2 ? 'text-base' : 'text-sm'} mt-1`}><Inline text={b.text} /></div>
            : <p key={i} className="m-0 whitespace-pre-wrap"><Inline text={b.text} /></p>)}
      {phone && copy}
    </div>
  )
})

const ICON: Record<string, typeof FileText> = { Read: FileText, Edit: Pencil, MultiEdit: Pencil, Write: Pencil,
  Patch: Pencil, Bash: SquareTerminal, Grep: Search, Glob: Search, TodoWrite: ListTodo, Thinking: Brain }

function ToolCard({ t, rise }: { t: Tool; rise: string }) {
  const [open, setOpen] = useState(false)
  const q = useContext(Find)
  const phone = useContext(Phone)
  const Icon = ICON[t.name] ?? Wrench
  if (t.todos) {
    return (
      <div className={`rounded-xl border border-line bg-card px-4 py-3 text-sm${rise}`}>
        <div className="mb-1 text-xs font-semibold text-dim">To do</div>
        {t.todos.map((todo, i) => (
          <div key={i} className={`flex items-center gap-2 py-0.5 ${todo.status === 'completed' ? 'text-dim line-through' : ''}`}>
            {todo.status === 'completed' ? <Check size={14} className="text-ok" />
              : <span className={`size-3 rounded-full border-2 ${todo.status === 'in_progress' ? 'border-accent' : 'border-line-strong'}`} />}
            {todo.text}
          </div>
        ))}
      </div>
    )
  }
  const body = t.diff || !!t.result?.trim() || t.detail  // an empty result (Cursor keeps none) opens to nothing
  const shown = open || (!!q && toolHolds(t, q))
  return (
    <div className={`overflow-hidden rounded-xl border bg-card ${t.error ? 'border-bad/50' : 'border-line'}${rise}`}>
      <button onClick={() => setOpen(!shown)} aria-expanded={shown} disabled={!body}
        className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-hover disabled:hover:bg-transparent${
          phone ? ' min-h-11 active:bg-pressed' : ''}`}>
        <Icon size={15} className="shrink-0 text-dim" />
        <b className="shrink-0 font-semibold">{t.verb}</b>
        <span className="min-w-0 truncate font-mono text-[12.5px] text-dim"><Hl text={t.target} /></span>
        <span className="flex-1" />
        {t.error && <span className="text-xs text-bad">failed</span>}
        {t.result === null && !t.error && <span className="text-xs text-dim">running</span>}
        {body && <ChevronDown size={14} className={`shrink-0 text-dim transition-transform ${shown ? 'rotate-180' : ''}`} />}
      </button>
      {shown && (
        <div className="border-t border-line">
          {t.detail && <div className="px-4 py-2 text-sm text-dim"><Hl text={t.detail} /></div>}
          {t.diff && (
            <div className="overflow-x-auto font-mono text-[12.5px] leading-5">
              {t.diff.map((d, i) => (
                <div key={i} className={`px-4 whitespace-pre ${d.kind === 'del' ? 'bg-bad-bg text-bad'
                  : d.kind === 'add' ? 'bg-ok-bg text-ok' : 'text-dim'}`}>
                  {d.kind === 'del' ? '− ' : d.kind === 'add' ? '+ ' : '  '}<Hl text={d.text} /></div>
              ))}
            </div>
          )}
          {t.result !== null && t.result.trim() && (
            <pre className="m-0 max-h-80 overflow-auto px-4 py-2 font-mono text-[12.5px] leading-5 text-dim"><Hl text={t.result} /></pre>
          )}
        </div>
      )}
    </div>
  )
}

/** One item of the chat. memo: drawn again only when it changed (sameItem) or starts to rise, not for every read
 * of the chat or key typed in the box (2,000 items took 110 ms each time). */
const Row = memo(function Row({ it, rise }: { it: Item; rise: string }) {
  const who = useContext(Who)
  const most = useContext(Phone) ? 'max-w-[88%]' : 'max-w-[78%]'  // how wide your messages may get
  if (it.kind === 'tool') return <ToolCard t={it} rise={rise} />
  if (it.kind === 'user' && it.again) {  // stopped before an answer, sent again below: kept, quietly
    return (
      <div className={`flex ${most} flex-col items-end gap-1 self-end${rise}`}>
        <div className="rounded-2xl border border-dashed border-line-strong px-4 py-2.5 whitespace-pre-wrap text-dim"><Hl text={it.text} /></div>
        <span className="text-xs text-dim">Stopped before {who} answered · sent again below</span>
      </div>
    )
  }
  if (it.kind === 'user') {
    return <div className={`${most} self-end rounded-2xl bg-control px-4 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere]${rise}`}><Hl text={it.text} /></div>
  }
  if (it.kind === 'command') {
    return <div className={`self-end font-mono text-sm text-dim${rise}`}><Hl text={it.text} /></div>
  }
  if (it.kind === 'note' && isHookNote(it.text)) {
    return <div role="alert" className={`rounded-xl border border-line-strong bg-warn-bg px-4 py-3 text-sm whitespace-pre-wrap${rise}`}>
      <b>{it.text.split('\n')[0]}</b>{it.text.includes('\n') && <>{'\n'}<Hl text={it.text.slice(it.text.indexOf('\n') + 1)} /></>}</div>
  }
  if (it.kind === 'note') return <div className={`text-center text-xs whitespace-pre-wrap text-dim${rise}`}><Hl text={it.text} /></div>
  return <Prose text={it.text} rise={rise} />
}, (a, b) => a.rise === b.rise && sameItem(a.it, b.it))

function Menu<T extends string>({ label, value, choices, onPick, note }: { label: string; value: string
  choices: { value: T; label: string; note: string }[]; onPick: (v: T) => void; note: string }) {
  const [open, setOpen] = useState(false)
  const phone = useContext(Phone)
  const useBack = useContext(Back)
  useBack(() => setOpen(false), open)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('mousedown', away)
    return () => window.removeEventListener('mousedown', away)
  }, [open])
  const shown = choices.find((c) => c.value === value)?.label ?? 'Default'
  return (
    <div ref={box} className="relative shrink-0">
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-sm hover:bg-hover ${
          phone ? 'h-9 whitespace-nowrap active:bg-pressed' : 'h-8'}`}>
        {phone && !choices.some((c) => c.value === value) ? <span>{label}</span>
          : <>{!phone && <span className="text-dim">{label}</span>}<b className="font-semibold">{shown}</b></>}
        <ChevronDown size={12} />
      </button>
      {open && phone && (  // a panel from the bottom: a list under the button would be cut by the row that scrolls
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-scrim" style={{ bottom: 'var(--kb, 0px)' }}
          onClick={() => setOpen(false)}>
          <div role="menu" aria-label={label} onClick={(e) => e.stopPropagation()}
            className="chat-in max-h-[85%] overflow-y-auto rounded-t-2xl bg-raised px-2 pt-2 pb-[calc(var(--bottom,0px)+12px)]
              shadow-[var(--shadow-dialog)]">
            <div className="mx-auto mb-1 h-1 w-9 rounded-full bg-line-strong" />
            <div className="px-3 pt-2 pb-1 font-semibold">{label}</div>
            {choices.map((c) => (
              <button key={c.value} role="menuitem" onClick={() => { setOpen(false); onPick(c.value) }}
                className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left
                  active:bg-pressed ${c.value === value ? 'bg-hover' : ''}`}>
                <span><b className="block font-semibold">{c.label}</b><span className="text-sm text-dim">{c.note}</span></span>
                {c.value === value && <Check size={18} className="shrink-0 text-accent" />}
              </button>
            ))}
            <div className="mt-1 border-t border-line px-3 pt-2.5 pb-1 text-sm text-dim">{note}</div>
          </div>
        </div>
      )}
      {open && !phone && (
        <div role="menu" aria-label={label}
          className="menu-in absolute top-9 left-0 z-30 w-64 rounded-xl bg-raised p-1.5 shadow-[var(--shadow-menu)]">
          {choices.map((c) => (
            <button key={c.value} role="menuitem" onClick={() => { setOpen(false); onPick(c.value) }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-hover
                ${c.value === value ? 'bg-hover' : ''}`}>
              <span><b className="block font-semibold">{c.label}</b><span className="text-xs text-dim">{c.note}</span></span>
              {c.value === value && <Check size={14} className="text-accent" />}
            </button>
          ))}
          <div className="mt-1 border-t border-line px-2.5 pt-2 pb-1 text-xs text-dim">{note}</div>
        </div>
      )}
    </div>
  )
}

const ANSWER_SHOWS_MS = 6000  // a pick still on Claude's screen after this: its buttons come back

/** phone: the Android app's layout; useBack: Android's Back closes the Model and Effort panels there. */
export function ChatView({ tab, shown, title, toggle, onTerminal, phone = false, useBack = noBack }: { tab: Tab
  shown: boolean; title: ReactNode; toggle: ReactNode; onTerminal: () => void; phone?: boolean; useBack?: UseBack }) {
  const toast = useToast()
  const input = useRef<HTMLTextAreaElement>(null)
  const go = useGo()
  const { state, send, key, clear, closeMenu, stop, background, mode } = useChat(tab, shown)
  const agent = chatAgentOf(tab.session) ?? CHAT_AGENTS[0]
  const who = agent.name
  const [switching, setSwitching] = useState<Mode | null>(null)  // a mode switch on its way (a few presses)
  const [draft, setDraft] = useState(() => loadDraft(tab))  // what you typed comes back with the view
  const [slash, setSlash] = useState(false)
  const [menuAt, setMenuAt] = useState<{ x: number; y: number; items: MenuItem[][] } | null>(null)
  const [model, setModel] = useState('')  // what you just picked, until Claude's next answer says what it used
  const [effort, setEffort] = useState('')
  const used = state.using  // read from Claude's latest answer (chat_view.using): the menus show what it really uses
  useEffect(() => { setModel(''); setEffort('') }, [used.model, used.effort])
  const list = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const dictionary = useDictionary()  // Settings, Dictionary: a double-click on a plain word shows what it means
  const [word, setWord] = useState<WordPick | null>(null)
  const atEnd = useRef(true)  // following the end: what comes in scrolls into view
  const gliding = useRef(false)  // a smooth scroll of ours to the end, on its way: it never ends following
  const lastTop = useRef(0)
  const [below, setBelow] = useState(false)  // something new came below while you read further up
  const [finding, setFinding] = useState(false)
  const [query, setQuery] = useState('')
  const [hit, setHit] = useState({ n: 0, total: 0 })
  const findBox = useRef<HTMLInputElement>(null)
  const q = finding ? query.trim() : ''
  const openFind = () => { setFinding(true); requestAnimationFrame(() => { findBox.current?.focus(); findBox.current?.select() }) }
  const closeFind = () => { setFinding(false); setQuery('') }
  const step = (back: boolean) => setHit((h) => h.total ? { ...h, n: (h.n + (back ? h.total - 1 : 1)) % h.total } : h)
  const screen = state.screen
  // what sits unsent in Claude's input box: a message it gave back when you stopped it before it answered, or the
  // one you went back to. It comes into the box below to edit; sending replaces it (2026-11-22 report)
  // Not the message you just sent, on its way in (2026-11-24 report: it came back into the box once sent)
  const sent = useRef<Sent | null>(null)  // your last message, while Claude's box may still show it on its way
  const inBox = screen?.draft ?? ''
  const echo = isEcho(inBox, sent.current)
  const given = echo ? '' : inBox
  // worked out again only when a read brought something (not for each key typed in the box)
  const shownItems = useMemo(() => items(state.events, state.cwd, given, state.links),
    [state.events, state.cwd, given, state.links])
  const took = useRef('')
  useEffect(() => {
    if (echo) { sent.current!.seen = true; return }
    if (!given) {
      took.current = ''
      if (sent.current?.seen) sent.current = null  // Enter took it: what shows there from now on is Claude's
      return
    }
    if (given === took.current) return
    took.current = given
    setDraft((d) => d.trim() ? d : given)
  }, [given, echo])
  useEffect(() => saveDraft(tab, draft), [tab, draft])
  const wait = starting(screen)  // Claude is still starting: say so, and nothing to switch yet
  const ask = screen?.ask ?? null

  // your message at once, dimmed until Claude's file has it (2026-11-24 report: sending looked like nothing happened)
  const [pending, setPending] = useState<Pending[]>([])
  const [now, setNow] = useState(() => Date.now())
  const sends = useRef(0)
  useEffect(() => {
    if (!pending.length) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [pending.length])
  const { left, took: inFile } = settle(pending, shownItems, given, now)
  useEffect(() => { if (left.length < pending.length) setPending(left) }, [left.length, pending.length])  // eslint-disable-line react-hooks/exhaustive-deps
  const swapped = useRef(new Set<string>())  // yours, in Claude's file in a dimmed copy's place: no second rise
  for (const id of inFile) swapped.current.add(id)

  // what arrives while you watch comes in with a short rise; never the history, on opening or coming back
  const seen = useRef<Arrivals | undefined>(undefined)
  const askId = ask ? `ask:${ask.question}` : ''
  // your pick shows at once, and the buttons can't be pressed again (a second press would answer the next question);
  // the card goes when Claude's screen moves on, or comes back after a while if it didn't
  const [answered, setAnswered] = useState<{ id: string; label: string } | null>(null)
  useEffect(() => {
    if (!answered) return
    if (answered.id !== askId) { setAnswered(null); return }
    const t = setTimeout(() => setAnswered(null), ANSWER_SHOWS_MS)
    return () => clearTimeout(t)
  }, [answered, askId])
  const pick = (o: { key: string; label: string }) => {
    setAnswered({ id: askId, label: o.label })
    key(o.key).catch((e) => { setAnswered(null); fail(e) })
  }
  seen.current = arrive(seen.current, [...shownItems.map((it) => it.id), ...(askId ? [askId] : [])], shown,
    state.waiting ? null : state.events)
  const live = useRef(false)
  live.current = !seen.current.quiet
  const rise = (id: string) => rises(seen.current!, id) && !swapped.current.has(id) ? ' chat-in' : ''

  // Ctrl+F (⌘F on a Mac) while the chat shows: find in the conversation
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown])
  // Ctrl+B, as in Claude: the shell command it runs now goes on in the background (only while Claude offers it)
  const canBackground = !!screen?.background
  useEffect(() => {
    if (!shown || !canBackground) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        background().catch(fail)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, canBackground])  // eslint-disable-line react-hooks/exhaustive-deps
  // the marks the chat drew: count them, mark the current one, bring it into view
  useEffect(() => {
    const marks = [...(list.current?.querySelectorAll<HTMLElement>('mark.chat-hit') ?? [])]
    setHit((h) => (h.total === marks.length && h.n < Math.max(marks.length, 1)) ? h : { n: 0, total: marks.length })
  }, [q, state.events.length])
  useEffect(() => {
    const marks = [...(list.current?.querySelectorAll<HTMLElement>('mark.chat-hit') ?? [])]
    marks.forEach((m, k) => { if (k === hit.n) m.dataset.on = '1'; else delete m.dataset.on })
    if (q && marks[hit.n]) { atEnd.current = false; gliding.current = false; marks[hit.n].scrollIntoView({ block: 'center' }) }
  }, [hit, q])

  /** To the end: smoothly for what arrives while you watch, at once for the history. */
  const toEnd = (smooth: boolean) => {
    const el = list.current
    if (!el) return
    const top = el.scrollHeight - el.clientHeight
    if (top - el.scrollTop < 1) return
    gliding.current = smooth && !calm()
    el.scrollTo({ top, behavior: gliding.current ? 'smooth' : 'auto' })
  }
  // follow the end while you are at it, whatever grows: a new item, a result, the working row, a question, a box
  // that takes room below. It followed only when the number of items changed, so you scrolled yourself
  // (2026-11-24 report: "I don't see any animation, or scrolling, I should scroll myself")
  useLayoutEffect(() => {
    const el = list.current, body = content.current
    if (!el || !body || typeof ResizeObserver === 'undefined') return
    const grew = new ResizeObserver(() => { if (atEnd.current) toEnd(live.current) })
    grew.observe(body)
    grew.observe(el)
    return () => grew.disconnect()
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (shown && atEnd.current) toEnd(false) }, [shown])  // eslint-disable-line react-hooks/exhaustive-deps
  // something new at the end while you read further up: a button takes you there
  const tip = `${shownItems.at(-1)?.id ?? ''} ${askId}`
  const lastTip = useRef(tip)
  useEffect(() => {
    if (tip !== lastTip.current && lastTip.current.trim() && !atEnd.current) setBelow(true)
    lastTip.current = tip
  }, [tip])
  const follow = () => { atEnd.current = true; setBelow(false); toEnd(true) }

  const fail = (e: Error) => toast(e.message, { kind: 'error' })
  // the same function from draw to draw: a new one would draw every link and path in the chat again (Open's users)
  const opening = useRef({ cluster: tab.cluster, cwd: state.cwd, go, toast })
  useLayoutEffect(() => { opening.current = { cluster: tab.cluster, cwd: state.cwd, go, toast } })
  const open = useCallback((s: Spot) => {
    const o = opening.current
    void openSpot(o.cluster, o.cwd, s, o.go, (t) => o.toast(t))
  }, [])
  const drop = (p: Pending) => setPending((ps) => ps.filter((x) => x.id !== p.id))
  const submit = (text = draft) => {
    const t = text.trim()
    if (!t) return
    if (phone && needsTerminal(t, agent.commands)) {  // its menu needs the terminal, which the phone doesn't have
      toast(`${t.split(/\s/)[0]} opens a menu the chat can't show. Use it in HPC Hub on your computer.`)
      return
    }
    const mine = text === draft  // a command from the / menu leaves what you typed in the box
    const p = pends(t) ? pend(t, shownItems, pending, Date.now(), `pending-${++sends.current}`) : null
    if (p) { setPending((ps) => [...ps, p]); setNow(p.at) }
    // not sent (a question or a menu is open): your text comes back to the box, never lost, and its copy goes
    const keep = (e: Error) => { setDraft((d) => d.trim() ? d : t); if (p) drop(p); fail(e) }
    if (needsTerminal(t, agent.commands)) {
      void send(t).then(onTerminal).catch(keep)
      toast('That command opens a menu: answer it in the terminal')
    } else {
      void send(t).catch(keep)
    }
    if (mine) setDraft('')
    sent.current = { text: t, at: Date.now(), seen: false }
    follow()  // what you send always takes you to the end
  }
  const command = (c: string) => {
    setSlash(false)
    if (!agent.controls || (c !== '/model' && c !== '/effort')) submit(c)  // ChatGPT's /model: its menu, in the terminal
    else if (!draft.trim()) setDraft(c + ' ')
    else toast(`Your message stays in the box. Pick ${c === '/model' ? 'a model' : 'an effort'} at the top instead`)
  }

  // on a phone the box grows with what you write, up to a few lines, and Enter makes a new line (Send sends)
  useLayoutEffect(() => {
    const el = input.current
    if (!phone || !el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [draft, phone])

  // ChatGPT: its own picker (a model, then a reasoning level) opens as cards here. The model and level come from
  // the line under its box, which goes away while it works: the last ones seen stay (2026-12-01: "Model Pick", greyed)
  const seenUsing = useRef<{ model?: string; effort?: string }>({})
  if (screen?.using?.model) seenUsing.current = screen.using
  const shownUsing = seenUsing.current
  const codexBusy = wait || !!screen?.ask || !!screen?.busy
  const [codexList, setCodexList] = useState<CodexModel[]>([])
  useEffect(() => {
    if (agent.id !== 'codex') return
    call<CodexModel[]>('chat.codex_models', { cluster: tab.cluster }).then(setCodexList).catch(() => setCodexList([]))
  }, [agent.id, tab.cluster])
  const [codexPick, setCodexPick] = useState<{ model?: string; effort?: string }>({})  // until the footer says it
  useEffect(() => { setCodexPick({}) }, [shownUsing.model, shownUsing.effort])
  const codexNow = codexPick.model || codexSlug(codexList, shownUsing.model)
  const codexEffort = codexPick.effort || effortValue(shownUsing.effort)
  const codexGo = (line: string, pick: { model?: string; effort?: string }) => {
    if (codexBusy) {
      toast(screen?.busy ? 'ChatGPT is working. Change the model when it is done' : 'Answer ChatGPT first')
      return
    }
    setCodexPick(pick)
    send(line).catch((e: Error) => { setCodexPick({}); fail(e) })
  }
  const codexMenus = codexList.length > 0 && <>
    <Menu label="Model" value={codexNow} choices={modelChoices(codexList)} note="Sends /model to ChatGPT."
      onPick={(v) => {
        const m = codexList.find((x) => x.slug === v)
        if (m) codexGo(modelLine(m, codexEffort), { model: v })
      }} />
    <Menu label="Effort" value={codexEffort} choices={effortChoices(codexList.find((x) => x.slug === codexNow) ?? codexList[0])}
      note="Sends /model to ChatGPT." onPick={(v) => codexGo(effortLine(v), { effort: v })} />
  </>
  const codexModel = (
    <button type="button" aria-disabled={codexBusy} onClick={() => {
      if (codexBusy) toast(screen?.busy ? 'ChatGPT is working. Change the model when it is done' : 'Answer ChatGPT first')
      else send('/model').catch(fail)
    }} title="Pick a model, then a reasoning level, right here"
      className={`flex shrink-0 items-center gap-1.5 rounded-lg border border-line-strong text-sm hover:bg-hover
        ${phone ? 'h-9 px-3' : 'h-8 px-2.5'}`}>
      <span className="text-dim">Model</span>
      <b className="font-semibold">{shownUsing.model ?? 'ChatGPT'}</b>
      {shownUsing.effort && <><span className="text-dim">·</span><b className="font-semibold">{shownUsing.effort}</b></>}
      <ChevronDown size={12} className="text-dim" />
    </button>
  )
  const controls = agent.id === 'codex' ? (codexMenus || codexModel) : agent.controls && <>
        <Menu label="Model" value={model || modelFamily(used.model)} choices={MODELS} note="Sends /model to Claude."
          onPick={(v) => { setModel(v); send(`/model ${v}`).catch(fail) }} />
        <Menu label="Effort" value={effort || used.effort} choices={EFFORTS} note="Sends /effort to Claude."
          onPick={(v) => { setEffort(v); send(`/effort ${v}`).catch(fail) }} />
        <div role="group" aria-label="Permission mode" className="flex shrink-0 rounded-lg border border-line-strong p-0.5">
          {MODES.map((m) => (
            <button key={m.value} title={wait ? 'Claude is still starting' : m.note} aria-pressed={screen?.mode === m.value}
              disabled={wait || !!switching}
              onClick={() => {
                setSwitching(m.value as Mode)
                mode(m.value as Mode).catch(fail).finally(() => setSwitching(null))
              }}
              className={`${phone ? 'h-8 px-3' : 'h-7 px-2.5'} rounded-md text-sm disabled:cursor-default ${switching === m.value
                ? 'animate-pulse bg-hover' : screen?.mode === m.value ? 'bg-selected font-semibold'
                : wait ? 'text-dim opacity-60' : 'text-dim hover:bg-hover'}`}>
              {m.label}</button>
          ))}
        </div>
        </>
  const small = phone ? 'h-10 px-3.5 text-sm active:bg-pressed' : 'h-8 px-3 text-sm'  // a button in a card

  return (
    <Find.Provider value={q}>
    <Who.Provider value={who}>
    <Open.Provider value={open}>
    <Phone.Provider value={phone}>
    <Back.Provider value={useBack}>
    <div className="absolute inset-0 z-[6] flex flex-col bg-view">
      {phone ? (
        // one row: Chat | Terminal, then Claude's switches (they scroll sideways), or where the chat runs. The tab bar
        // above already names the chat.
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line pl-3">
          {toggle}
          {controls
            ? <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pr-3 [scrollbar-width:none]">{controls}</div>
            : <div className="min-w-0 flex-1 pr-3">{title}</div>}
        </div>
      ) : (
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-4 py-2">
        {toggle}
        {title}
        <span className="flex-1" />
        {controls}
      </div>
      )}

      <div ref={area} className="relative min-h-0 flex-1">
      {menuAt && <ContextMenu x={menuAt.x} y={menuAt.y} sections={menuAt.items} onClose={() => setMenuAt(null)} />}
      {finding && <TextFind input={findBox} query={query} hit={hit} onQuery={setQuery} onStep={step} onClose={closeFind} />}
      <div ref={list} className="h-full overflow-y-auto select-text overscroll-contain" onContextMenu={(e) => {
          // our own menu: the web view's offered "Copy Link Location" for a path, which copied the page's own
          // address (2026-12-01). A path: copy it or open it; a link: copy or open; a selection: copy it
          const a = (e.target as HTMLElement).closest<HTMLElement>('a[data-spot], a[data-url]')
          const picked = window.getSelection()?.toString() ?? ''
          const items = chatMenu(a?.dataset.spot ? JSON.parse(a.dataset.spot) as Spot : null, a?.dataset.url ?? '', picked,
            { copy: (t) => void Promise.resolve(copyText(t)).then(() => toast('Copied')).catch(() => toast('Could not copy')), open,
              link: (u) => void openLink(u) })
          if (!items.length) return
          e.preventDefault()
          setMenuAt({ x: e.clientX, y: e.clientY, items })
        }}
        onDoubleClick={(e) => {  // a double-click, so a single click still just places the cursor or ends a selection
          if (!dictionary || !content.current) return
          const w = wordUnder(e, content.current)
          if (w) setWord(w)
        }}
        onScroll={(e) => {
          const el = e.currentTarget
          const gap = el.scrollHeight - el.scrollTop - el.clientHeight
          const up = el.scrollTop < lastTop.current - 1  // ours only goes down: up is you (or the end moving up)
          lastTop.current = el.scrollTop
          if (gliding.current && !up) { if (gap < 2) gliding.current = false; return }
          gliding.current = false
          atEnd.current = gap < 80
          if (atEnd.current) setBelow(false)
        }}
        /* you scrolling (the wheel, a touch, a drag on the bar, keys) ends a glide of ours: from there you decide */
        onWheel={(e) => { if (e.deltaY < 0) gliding.current = false }}
        /* the dictionary card stays by its word: you scrolling away closes it (new messages coming in don't) */
        onWheelCapture={() => { if (word) setWord(null) }}
        onPointerDown={() => { gliding.current = false }}
        onKeyDown={() => { gliding.current = false }}>
        <div ref={content} className={`mx-auto flex w-full max-w-[820px] flex-col gap-3.5 ${phone ? 'px-3 pt-3' : 'px-6 pt-5'} pb-3`}>
          {state.unknown && phone && (
            <div className="rounded-xl border border-line bg-card p-4 text-sm">
              This chat started before HPC Hub could follow it, so it can't show here. Open it in HPC Hub on your
              computer, or start a new chat. Chats you start or resume from now on show here.
            </div>
          )}
          {state.unknown && !phone && (
            <div className="rounded-xl border border-line bg-card p-4 text-sm">
              This chat started before HPC Hub could follow it, so it shows only in the terminal. Chats you start or
              resume from now on show here.
              <div className="mt-3"><button onClick={onTerminal} className={`${small} rounded-lg border border-line-strong hover:bg-hover`}>Open the terminal</button></div>
            </div>
          )}
          {state.waiting && !state.unknown && <div className="py-10 text-center text-sm text-dim">
            {screen?.box && agent.ready ? agent.ready : agent.waiting}</div>}
          {!state.waiting && wait && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-dim">
              <span className="size-2 animate-pulse rounded-full bg-[var(--color-orange)]" />{who} is starting…
            </div>
          )}
          {state.trimmed && <div className="text-center text-xs text-dim">Earlier messages are in the terminal</div>}
          {shownItems.map((it) => <Row key={it.id} it={it} rise={rise(it.id)} />)}
          {left.map((p) => (  // yours, on its way: dimmed until Claude's file has it, then that one stands here
            <div key={p.id} className={`chat-in flex ${phone ? 'max-w-[88%]' : 'max-w-[78%]'} flex-col items-end gap-1 self-end`}>
              <div className="rounded-2xl bg-control px-4 py-2.5 whitespace-pre-wrap opacity-60 [overflow-wrap:anywhere]"><Hl text={p.text} /></div>
              <span className="text-xs text-dim">{pendingNote(p, !!screen?.busy, now, who)}</span>
            </div>
          ))}
          {ask && (
            <div key={askId} className={`flex flex-col gap-2.5 rounded-xl border p-3.5 ${ask.permission ? 'border-warn/50 bg-warn-bg' : 'border-accent/40 bg-accent-soft'}${rise(askId)}`}>
              <div className="font-semibold">{ask.question}</div>
              {ask.detail && <pre className={`m-0 max-h-40 overflow-auto rounded-lg bg-inset px-3 py-2 font-mono text-[12.5px]${phone ? ' whitespace-pre-wrap [overflow-wrap:anywhere]' : ''}`}>{ask.detail}</pre>}
              {answered?.id === askId ? (
                <div className={`flex items-center gap-2 text-sm text-dim${phone ? ' min-h-12' : ''}`} role="status">
                  <span className="size-2 animate-pulse rounded-full bg-[var(--color-orange)]" />Sent: {answered.label}
                </div>
              ) : <div className={`flex flex-col ${phone ? 'gap-2' : 'gap-1.5'}`}>
                {ask.options.map((o) => (
                  <button key={o.key} onClick={() => pick(o)}
                    className={`rounded-lg border border-line-strong bg-window px-3 text-left hover:bg-hover ${phone
                      ? 'min-h-12 py-2.5 active:bg-pressed' : 'py-2 text-sm'}`}>
                    {/^\d$/.test(o.key) && <span className="mr-2 text-dim">{o.key}</span>}{o.label}</button>
                ))}
              </div>}
              {ask.menu && phone ? (
                <div className="flex flex-col gap-2">
                  <p className="m-0 text-sm text-dim">{who} has a menu open that the chat can't work. Close it to go on; your message sends after that.</p>
                  <button onClick={() => closeMenu().catch(fail)} className={`${small} self-start rounded-lg border border-line-strong bg-window`}>Close it (Esc)</button>
                </div>
              ) : ask.menu ? (
                <div className="flex flex-col gap-2">
                  <p className="m-0 text-sm text-dim">{who} has a menu open that only the terminal can work. Your message sends once it is closed.</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={onTerminal} className={`${small} rounded-lg border border-line-strong bg-window hover:bg-hover`}>Open in terminal</button>
                    <button onClick={() => closeMenu().catch(fail)} className={`${small} rounded-lg border border-line-strong bg-window hover:bg-hover`}>Close it (Esc)</button>
                  </div>
                </div>
              ) : !phone && <button onClick={onTerminal} className="self-start text-sm text-dim underline hover:text-text">Open in terminal</button>}
            </div>
          )}
          {screen?.busy && (
            <div className="chat-fade flex flex-wrap items-center gap-2 text-sm text-dim">
              <span className="typing" aria-hidden="true"><span /><span /><span /></span>{who} is working
              {/* on a phone Stop sits beside Send */}
              {!phone && <button onClick={() => { sent.current = null; stop().catch(fail) }} className="ml-2 rounded-md border border-line-strong px-2 py-0.5 text-xs hover:bg-hover">Stop</button>}
              {screen.background && (
                <button onClick={() => background().catch(fail)} title={`Ctrl+B: the command goes on in the background and ${who} carries on`}
                  className={`rounded-md border border-line-strong hover:bg-hover ${phone ? 'h-9 px-3 text-sm' : 'px-2 py-0.5 text-xs'}`}>Run in background</button>
              )}
            </div>
          )}
          {state.error && <div className="text-sm text-bad">{state.error}</div>}
        </div>
      </div>
      {word && dictionary && area.current && <WordCard key={word.word} pick={word} box={area.current} onClose={() => setWord(null)} />}
      {below && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center">
          <button onClick={follow}
            className={`chat-in pointer-events-auto flex items-center gap-1.5 rounded-full border border-line-strong bg-window
              shadow-[var(--shadow-menu)] hover:bg-hover ${phone ? 'h-10 px-4 text-sm' : 'h-7 px-3 text-xs'}`}>
            <ArrowDown size={12} />New messages</button>
        </div>
      )}
      </div>

      <div className={`shrink-0 ${phone ? 'border-t border-line px-2 pt-2 pb-2' : 'px-6 pb-4'}`}>
        <div className="relative mx-auto w-full max-w-[820px]">
          {slash && (
            <div role="menu" aria-label="Commands"
              className={`menu-in absolute bottom-full left-0 z-30 mb-2 rounded-xl bg-raised p-1.5 shadow-[var(--shadow-menu)] ${phone
                ? 'right-0 max-h-[50vh] overflow-y-auto' : 'w-96'}`}>
              {agent.commands.filter((c) => !phone || c.now).map((c) => (
                <button key={c.name} role="menuitem" onClick={() => command(c.name)}
                  className={`flex w-full items-baseline gap-3 rounded-lg px-2.5 text-left text-sm hover:bg-hover ${phone
                    ? 'min-h-11 py-2.5 active:bg-pressed' : 'py-2'}`}>
                  <span className="w-20 shrink-0 font-mono text-accent-text">{c.name}</span><span className="text-dim">{c.note}</span>
                </button>
              ))}
              <div className="mt-1 border-t border-line px-2.5 pt-2 pb-1 text-xs text-dim">{phone
                ? 'Others open a menu: use them in HPC Hub on your computer.' : 'Others open the terminal for that step.'}</div>
            </div>
          )}
          {given && (
            <div className={`mb-2 flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-1.5 text-sm${phone ? ' flex-wrap' : ''}`}>
              <span className={phone ? 'w-full' : 'min-w-0 flex-1'}>{hookBlocked(state.events)
                ? <>A hook in your Claude setup refused this message (it says why above), so it is back in {who}'s box.
                  Do what the hook asks, then send it again.</>
                : gaveBack(state.events, given)
                ? <>{who} gave your message back, unsent. Edit it below and send: it replaces what is in {who}'s box.</>
                : <>{who}'s box has text that wasn't sent: <b className="[overflow-wrap:anywhere]">"{given.length > 60 ? `${given.slice(0, 60)}…` : given}"</b>.
                  Sending a message replaces it.</>}</span>
              <button onClick={() => { const was = given; clear().then(() => setDraft((d) => d.trim() === was.trim() ? '' : d)).catch(fail) }}
                className={`shrink-0 rounded-md border border-line-strong bg-window hover:bg-hover ${phone ? 'h-9 px-3' : 'px-2 py-0.5 text-xs'}`}>
                Clear</button>
              {draft.trim() !== given.trim() && (
                <button onClick={() => setDraft(given)}
                  className={`shrink-0 rounded-md border border-line-strong bg-window hover:bg-hover ${phone ? 'h-9 px-3' : 'px-2 py-0.5 text-xs'}`}>
                  Edit {who}'s copy</button>
              )}
            </div>
          )}
          <div className={phone ? 'flex items-end gap-1.5 rounded-3xl border border-line-strong bg-window p-1'
            : 'flex flex-col gap-2 rounded-2xl border border-line-strong bg-window px-3 py-2.5'}>
            <label htmlFor={`msg-${tab.key}`} className="sr-only">Message {who}</label>
            {phone && <button onClick={() => setSlash(!slash)} aria-label="Commands" aria-expanded={slash}
              className="size-10 shrink-0 rounded-full font-mono text-dim active:bg-pressed">/</button>}
            <textarea ref={input} id={`msg-${tab.key}`} rows={phone ? 1 : 2} value={draft} placeholder={`Message ${who}`}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (!phone && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
              enterKeyHint={phone ? 'enter' : undefined}
              className={`resize-none bg-transparent outline-none placeholder:text-faint ${phone
                ? 'min-h-10 min-w-0 flex-1 py-2 text-[16px] leading-6' : 'leading-[21px]'}`} />
            {phone ? <>
              {screen?.busy && <button onClick={() => { sent.current = null; stop().catch(fail) }} aria-label={`Stop ${who}`}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line-strong px-3 text-sm active:bg-pressed">
                <Square size={12} fill="currentColor" />Stop</button>}
              <button onClick={() => submit()} disabled={!draft.trim()}
                className="h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-40">Send</button>
            </> : (
            <div className="flex items-center gap-1.5">
              <button onClick={() => setSlash(!slash)} aria-label="Commands" aria-expanded={slash}
                className="h-7 min-w-7 rounded-md border border-line-strong px-2 font-mono text-dim hover:bg-hover">/</button>
              <span className="flex-1" />
              <span className="text-xs text-dim">Enter sends · Shift+Enter new line</span>
              <button onClick={() => submit()} disabled={!draft.trim()}
                className="h-7 rounded-md bg-accent px-3 text-sm font-semibold text-on-accent disabled:opacity-40">Send</button>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </Back.Provider>
    </Phone.Provider>
    </Open.Provider>
    </Who.Provider>
    </Find.Provider>
  )
}

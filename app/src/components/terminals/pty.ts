import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

import { call, on } from '../../rpc'
import { inTauri } from '../app/platform'

const CHANNEL = 'hpc-hub-channel'

type Handlers = { data: (bytes: Uint8Array) => void; exit: (code: number) => void }
const handlers = new Map<number, Handlers>()
// Output that came before its terminal said hello (pty_open answers after the command already started)
const early = new Map<number, (Uint8Array | { code: number })[]>()
const closed = new Set<number>()
let opening = 0  // terminals asked for whose id hasn't come back yet: output for an unknown id may be theirs
export const EARLY_MAX = 512  // pieces of output kept for a terminal that is still saying hello

function deliver(id: number, item: Uint8Array | { code: number }) {
  const h = handlers.get(id)
  if (closed.has(id)) {
    if (!(item instanceof Uint8Array)) closed.delete(id)
  } else if (!h) {
    if (!opening) return leftOver(id, item instanceof Uint8Array)
    const kept = early.get(id) ?? []
    if (kept.length < EARLY_MAX) kept.push(item)
    early.set(id, kept)
  } else if (item instanceof Uint8Array) {
    h.data(item)
  } else {
    handlers.delete(id)
    h.exit(item.code)
  }
}

/** Output of a terminal this page never opened: one from before the window was loaded again (its drawing process
 * stopped, window_crash.rs). Nothing shows it, yet it stayed attached to its tmux session at its old size, and all it
 * printed was kept here, copied over on every piece (2026-11-29: the window crashed while Codex started and came
 * back with Codex attached twice). So it is closed; the session runs on and its tab attaches again. */
function leftOver(id: number, running: boolean) {
  early.delete(id)
  if (running) ptyClose(id).catch(() => {})
}

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))

const ready = inTauri ? Promise.all([
  listen<{ id: number; data: string }>('pty-data', (e) => deliver(e.payload.id, bytes(e.payload.data))),
  listen<{ id: number; code: number }>('pty-exit', (e) => deliver(e.payload.id, { code: e.payload.code })),
]) : Promise.resolve()

on('term-data', (d) => { const p = d as { id: number; data: string }; deliver(-p.id, bytes(p.data)) })
on('term-exit', (d) => { const p = d as { id: number; code: number }; deliver(-p.id, { code: p.code }) })

/** Start argv in a PTY; data and exit get its output and its end. */
export async function ptyOpen(argv: string[], cols: number, rows: number, h: Handlers): Promise<number> {
  let id: number
  opening++
  try {
    if (argv[0] === CHANNEL) {
      id = -(await call<number>('terminals.open_channel', { argv, cols, rows }))
    } else {
      await ready
      id = await invoke<number>('pty_open', { argv, cols, rows })
    }
    handlers.set(id, h)
    for (const item of early.get(id) ?? []) deliver(id, item)
    early.delete(id)
  } finally {
    opening--
    // what waited and turned out to be nobody's is left over from before a reload
    if (!opening) {
      for (const [other, items] of [...early]) leftOver(other, items[items.length - 1] instanceof Uint8Array)
    }
  }
  return id
}

// Keys to a backend terminal go one call at a time (the backend answers calls on several threads), with what
// was typed meanwhile sent together next
const typed = new Map<number, { busy: boolean; pending: string }>()

async function channelWrite(id: number, data: string) {
  const q = typed.get(id) ?? { busy: false, pending: '' }
  typed.set(id, q)
  q.pending += data
  if (q.busy) return
  q.busy = true
  try {
    while (q.pending) {
      const chunk = q.pending
      q.pending = ''
      await call('terminals.write', { id: -id, data: chunk })
    }
  } finally {
    q.busy = false
  }
}

export const ptyWrite = (id: number, data: string) =>
  id < 0 ? channelWrite(id, data) : invoke('pty_write', { id, data })
export const ptyResize = (id: number, cols: number, rows: number) =>
  id < 0 ? call('terminals.resize', { id: -id, cols, rows }) : invoke('pty_resize', { id, cols, rows })

export function ptyClose(id: number) {
  handlers.delete(id)
  closed.add(id)
  typed.delete(id)
  return id < 0 ? call('terminals.close', { id: -id }) : invoke('pty_close', { id })
}

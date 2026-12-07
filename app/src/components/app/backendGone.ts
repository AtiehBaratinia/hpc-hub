// The backend (the Python part that talks to the clusters) stopped by itself. Before, the window just waited: every
// call stayed unanswered and nothing said why. Now the window hears "rpc-closed" (src-tauri/src/backend.rs) and
// rpc.ts fails each waiting call at once; when nobody asked it to stop (crashed), a banner says so with Restart and
// where the log is (BackendStopped.tsx). Quit, an update and Restart itself stop it on purpose: no banner then.
// Nothing restarts by itself: the owner chose a button.
import { invoke } from '@tauri-apps/api/core'

import { noted } from '../report/recent'
import { inTauri } from './platform'

/** What the window says when the backend ended (backend.rs Ended). An older window shell says nothing (null). */
export type Ended = { crashed: boolean; log?: string | null }

let stopped: Ended | null = null
const listeners = new Set<(e: Ended | null) => void>()

const isEnded = (e: unknown): e is Ended =>
  typeof e === 'object' && e !== null && (e as Ended).crashed === true

/** rpc.ts, on "rpc-closed": shows the banner when it crashed, not when it was stopped on purpose. */
export function backendEnded(e: unknown) {
  if (!isEnded(e) || stopped) return
  stopped = { crashed: true, log: typeof e.log === 'string' && e.log ? e.log : null }
  listeners.forEach((fn) => fn(stopped))
}

/** The crash the banner shows, or null while the backend runs. */
export const backendStopped = () => stopped

/** fn gets each change, and the current state right away. */
export function onBackendStopped(fn: (e: Ended | null) => void): () => void {
  listeners.add(fn)
  fn(stopped)
  return () => { listeners.delete(fn) }
}

/** When the page starts: a page loaded again after the backend crashed missed "rpc-closed", so it asks. */
export async function checkBackend(): Promise<void> {
  if (!inTauri) return
  const e = await invoke<Ended | null>('backend_stopped')
    .catch(noted('Could not ask whether the backend stopped', null))  // an older window shell lacks the command
  backendEnded(e)
}

/** Restart: a new backend (backend_restart in backend.rs), then the page loads again, so everything it shows comes
 * from the new one. Throws when it could not start; the banner shows why. */
export async function restartBackend(reload: () => void = () => location.reload()): Promise<void> {
  await invoke('backend_restart')
  reload()
}

/** Tests only. */
export function forgetStopped() { stopped = null; listeners.clear() }

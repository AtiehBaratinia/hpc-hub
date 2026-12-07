// What went wrong lately, for a bug report: each failed backend call with the ref of its traceback in the backend
// (hpc_hub/api/recent.py), and each error the page didn't catch. Nothing leaves this computer before Send; the
// caught lines are also written to HPC Hub's own log on disk (diskLog.ts), so they outlive a crash or a restart.
import { toDisk } from './diskLog'

export type Failure = { at: number; method: string; message: string; ref?: number }

const KEPT = 30
const MATCH_MS = 30_000  // a toast this soon after a failed call shows that call's error

const failures: Failure[] = []
const caught: { at: number; text: string; n: number }[] = []
const kept = new WeakSet<object>()  // errors already in failures (a failed call): noted() leaves them out

const clock = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour12: false })
const lastLine = (s: string) => s.trim().split('\n').pop()?.trim() ?? ''

export function noteFailure(method: string, message: string, ref?: number, error?: object) {
  failures.push({ at: Date.now(), method, message, ref })
  if (failures.length > KEPT) failures.shift()
  if (error) kept.add(error)
}

/** An error the page caught (window error, a promise nobody waited for, a page that crashed). The same text again
 * is counted on its line, not added: a check that fails every minute while offline would push out all the rest. */
export function noteCaught(text: string) {
  const i = caught.findIndex((c) => c.text === text)
  const n = i < 0 ? 1 : caught.splice(i, 1)[0].n + 1
  caught.push({ at: Date.now(), text, n })
  if (caught.length > KEPT) caught.shift()
  toDisk(text, n)
}

const why = (e: unknown) => (e instanceof Error ? e.message || e.name : String(e)) || 'no reason given'

/** For a failure the code lets go on from without a message on screen (2026-12-06, the owner: "silent is bad"):
 * kept for a bug report's log as "what: why", and fallback given in its place. A failed backend call is kept already
 * (rpc.ts), so only what else went wrong is added, such as a bug in the code that used the answer.
 *   call('files.places', ...).then(setPlaces).catch(noted('Could not list the places'))  */
export function noted<T = void>(what: string, fallback?: T) {
  return (e: unknown): T => {
    if (!(typeof e === 'object' && e !== null && kept.has(e))) noteCaught(`${what}: ${why(e)}`)
    return fallback as T
  }
}

/** The app's own log lines for a report: the errors it caught, oldest first. */
export const caughtLines = () => caught.map((c) => `${clock(c.at)}  ${c.text}${c.n > 1 ? ` (${c.n} times)` : ''}`)

/** The failed call a message on screen comes from: shown text holds the call's message (or its last line). */
export function failureFor(text: string, now = Date.now()): Failure | undefined {
  for (let i = failures.length - 1; i >= 0; i--) {
    const f = failures[i]
    if (now - f.at > MATCH_MS) break
    const line = lastLine(f.message)
    if (line.length >= 4 && (text.includes(line) || line.includes(text.trim()))) return f
  }
  return undefined
}

/** Tests only. */
export function forgetAll() {
  failures.length = 0
  caught.length = 0
}

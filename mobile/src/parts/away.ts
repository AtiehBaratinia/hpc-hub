// The app out of sight (another app in front, or the screen off) and the phone's network, for the backend
// (hpc_hub/api/away.py): out of sight it keeps alive less often and stops its checks every 30 s; a minute later the
// terminals stop showing their tmux sessions, so the cluster has no output to push to a phone nobody looks at (each
// push wakes it) and keeps the login. Coming back checks every cluster at once, and the terminals attach again
// (the backend's "awake" event, as after a laptop's sleep). Android's network callback (KeepAliveService.kt) says
// when the phone moves to another network: the VPN gets back in at once. docs/design/android.md, "Staying connected".
import { Channel, invoke } from '@tauri-apps/api/core'

import { setHiddenPace } from '@shared/components/app/watch'
import { sleepNow } from '@shared/components/terminals/tabs'
import { call } from '@shared/rpc'
import type { Session } from '@shared/types/clusters'

export const PAUSE_AFTER_MS = 60_000  // a quick look at Duo or another app doesn't pause anything
export const HIDDEN_WATCH_MS = 5 * 60_000  // jobs and node time while out of sight (app/watch.ts)
export const PAUSED = 'Paused while HPC Hub is in the background. It comes back when you open it.'

type PhoneEvent = { kind: 'network'; network: string; type: string } | { kind: 'disconnect' }

let started = false

/** Start once (App.tsx, through PhoneWatch): visibility, the network and the notification's Disconnect. */
export function watchAway() {
  if (started) return
  started = true
  setHiddenPace(HIDDEN_WATCH_MS)
  let pause: ReturnType<typeof setTimeout> | null = null
  const seen = () => {
    const away = document.visibilityState === 'hidden'
    call('app.away', { away }).catch(() => {})
    if (pause) clearTimeout(pause)
    pause = away ? setTimeout(() => sleepNow(undefined, PAUSED), PAUSE_AFTER_MS) : null
  }
  document.addEventListener('visibilitychange', seen)
  if (document.visibilityState === 'hidden') seen()

  if (!('__TAURI_INTERNALS__' in window)) return
  const channel = new Channel<PhoneEvent>()
  channel.onmessage = (e) => {
    if (e.kind === 'network') call('app.network', { network: e.network }).catch(() => {})
    else if (e.kind === 'disconnect') disconnectAll()
  }
  invoke('keep_alive_listen', { channel }).catch(() => {})  // an older shell: the health check still notices
}

/** The notification's Disconnect: every cluster, as Settings' Disconnect all, and any waiting to connect again
 *  (the service then stops, as nothing is connected). */
function disconnectAll() {
  call<Session[]>('sessions.list').then((sessions) => {
    for (const s of sessions) {
      if (s.state !== 'Disconnected') call('clusters.disconnect', { cluster: s.id }).catch(() => {})
    }
  }).catch(() => {})
}

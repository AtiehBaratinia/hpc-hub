// Is the on-screen keyboard up while a code editor has the focus? One set of listeners, shared by the Code page
// (its key row, and the header giving its room to the editor). Android shrinks the visual viewport, not the window,
// when the keyboard opens.
import { useSyncExternalStore } from 'react'

const LIFT = 120  // px the visual viewport shrinks by before it counts as a keyboard, not a toolbar

let up = false
const listeners = new Set<() => void>()
let stop: (() => void) | null = null

function check() {
  const typing = !!document.activeElement?.closest('.cm-editor')
  const vv = window.visualViewport
  const next = typing && (vv ? window.innerHeight - vv.height > LIFT : true)
  if (next === up) return
  up = next
  listeners.forEach((fn) => fn())
}

function start() {
  const vv = window.visualViewport
  let later = 0
  const left = () => { later = window.setTimeout(check, 50) }  // focus moves on the next tick
  vv?.addEventListener('resize', check)
  document.addEventListener('focusin', check)
  document.addEventListener('focusout', left)
  return () => {
    vv?.removeEventListener('resize', check)
    document.removeEventListener('focusin', check)
    document.removeEventListener('focusout', left)
    clearTimeout(later)
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  if (!stop) stop = start()
  return () => {
    listeners.delete(fn)
    if (!listeners.size && stop) { stop(); stop = null; up = false }
  }
}

export function useEditorKeyboard(): boolean {
  return useSyncExternalStore(subscribe, () => up, () => false)
}

/** Any page: while the on-screen keyboard is up, --kb on <html> is how much of the window it covers, so the page
 *  (App.tsx) and the windows over it (index.css) end above it, and a box at the bottom (the chat's) stays in view.
 *  html[data-kb] is set meanwhile. Where the WebView makes the window itself smaller, --kb stays 0. Call once. */
export function watchKeyboard(): () => void {
  const vv = window.visualViewport
  if (!vv) return () => {}
  const root = document.documentElement
  const check = () => {
    const covered = Math.max(0, Math.round(window.innerHeight - vv.height))
    if (covered > LIFT) {
      root.style.setProperty('--kb', `${covered}px`)
      root.dataset.kb = ''
      if (vv.offsetTop > 0) window.scrollTo(0, 0)  // the page fits above the keyboard now: nothing to pan to
    } else if ('kb' in root.dataset) {
      root.style.removeProperty('--kb')
      delete root.dataset.kb
    }
  }
  vv.addEventListener('resize', check)
  vv.addEventListener('scroll', check)
  check()
  return () => { vv.removeEventListener('resize', check); vv.removeEventListener('scroll', check) }
}

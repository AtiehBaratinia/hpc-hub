// What some menu commands do that isn't a page's: a page's own key sent to it, text editing where you type, zoom and
// full screen. Each works in the app and in the plain-browser demo.
import { noted } from '../../report/recent'
import { readClipboard } from '../clipboard'
import { inTauri } from '../platform'
import { keyEvent, specFor, type Keys, type Spec } from './keys'
import { focusBefore } from './store'

const inTerminal = (el: Element | null) => !!el?.closest?.('.xterm')

/** The terminal on screen: its key box, which xterm listens to. */
function shownTerminal(): HTMLElement | null {
  const boxes = [...document.querySelectorAll<HTMLElement>('.xterm .xterm-helper-textarea')]
  return boxes.find((b) => (b.closest('.xterm') as HTMLElement | null)?.offsetParent) ?? null
}

/** The page's own key, sent to where the focus was before the menu, as if pressed there. Find, Go to file and the
 *  Terminal panel are the page's keys: the menu runs the very same code. terminal: to a terminal (its copy and
 *  paste), the one on screen when the focus wasn't in one. Returns whether someone answered it. */
export function sendKey(spec: Spec, terminal = false): boolean {
  let at = focusBefore()
  if (terminal && !inTerminal(at)) at = shownTerminal()
  at?.focus({ preventScroll: true })
  const e = new KeyboardEvent('keydown', keyEvent(spec))
  ;(at ?? document.body).dispatchEvent(e)
  return e.defaultPrevented
}

const EDIT_KEYS: Record<Edit, Keys> = { undo: 'mod+z', redo: { windows: 'mod+y', linux: 'mod+shift+z',
  macos: 'mod+shift+z' }, cut: 'mod+x', copy: 'mod+c', paste: 'mod+v', selectAll: 'mod+a' }
export type Edit = 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll'

/** Edit's Undo, Copy, Paste... where you were typing. The key goes first (the code editor answers its own Ctrl+Z, and
 *  the Files page pastes files on Ctrl+V); else the web view's own editing does it. In a terminal Copy and Paste are
 *  the terminal's (Ctrl+C there would stop the program); the rest do nothing there. */
export function edit(what: Edit) {
  const at = focusBefore()
  if (inTerminal(at)) {
    if (what === 'copy' || what === 'cut') sendKey('ctrl+shift+c', true)
    else if (what === 'paste') sendKey('ctrl+shift+v', true)
    return
  }
  if (sendKey(specFor(EDIT_KEYS[what]) ?? 'mod+z')) return
  if (what === 'paste') {
    void readClipboard().then((text) => { if (text) document.execCommand('insertText', false, text) })
  } else {
    document.execCommand(what)
  }
}

// Zoom: the whole window (text, icons, terminals) in steps, kept for the next start
const STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]
const ZOOM_KEY = 'hpchub-zoom'

/** The next step from zoom z: bigger (1), smaller (-1) or back to 100 % (0). */
export function nextZoom(z: number, step: 1 | -1 | 0): number {
  if (step === 0) return 1
  if (step > 0) return STEPS.find((s) => s > z + 0.001) ?? STEPS[STEPS.length - 1]
  return [...STEPS].reverse().find((s) => s < z - 0.001) ?? STEPS[0]
}

function savedZoom(): number {
  try {
    const z = Number(localStorage.getItem(ZOOM_KEY))
    return STEPS.includes(z) ? z : 1
  } catch {  // quiet: no storage (a private window): the default
    return 1
  }
}

let zoomNow = savedZoom()

async function applyZoom(z: number) {
  if (inTauri) {
    const { getCurrentWebview } = await import('@tauri-apps/api/webview')
    await getCurrentWebview().setZoom(z)
  } else {
    document.documentElement.style.setProperty('zoom', z === 1 ? '' : String(z))
  }
}

export function zoom(step: 1 | -1 | 0) {
  zoomNow = nextZoom(zoomNow, step)
  try { localStorage.setItem(ZOOM_KEY, String(zoomNow)) } catch { /* quiet: private window: this time only */ }
  void applyZoom(zoomNow).catch(noted('Could not zoom the window'))
}

/** At start: the zoom picked last time. */
export function restoreZoom() {
  if (zoomNow !== 1) void applyZoom(zoomNow).catch(noted('Could not zoom the window'))
}

/** Full screen, or back. */
export async function fullScreen() {
  if (inTauri) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const w = getCurrentWindow()
    await w.setFullscreen(!(await w.isFullscreen()))
  } else if (document.fullscreenElement) {
    await document.exitFullscreen()
  } else {
    await document.documentElement.requestFullscreen()
  }
}

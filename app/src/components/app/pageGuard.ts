// 2026-11-29 report: saving a cluster file from Code gave "HPC Hub.html". The web view's own right-click menu
// (Save as, Print, Refresh) and keys (Ctrl+S, Ctrl+P) act on the app's page itself, named after its title.
import { isMac } from './platform'

type Key = { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
type Target = { closest?: (q: string) => unknown } | null

/** Keys the web view answers with its own page dialog: save page (S), print (P), open (O), view source (U),
 *  downloads (J). By the key's place too (code): with a Persian layout S types س. Only the browser's part is
 *  stopped: the app's own Ctrl+S still saves the file. */
export function pageKey(e: Key, mac = isMac): boolean {
  if (!(mac ? e.metaKey : e.ctrlKey) || e.altKey) return false
  return /^[spouj]$/i.test(e.key) || /^Key[SPOUJ]$/.test(e.code ?? '')
}

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/** The web view's right-click menu is kept where it helps: a text box (cut, copy, paste) or picked text (copy). */
export function nativeMenu(target: Target, picked: string): boolean {
  return !!target?.closest?.(EDITABLE) || picked.trim() !== ''
}

/** Once, at start (main.tsx). On window, after the page's own handlers: those on document that look at
 *  defaultPrevented (the editor took the key) still see only the editor's. */
export function installPageGuard() {
  window.addEventListener('keydown', (e) => { if (pageKey(e)) e.preventDefault() })
  window.addEventListener('contextmenu', (e) => {
    if (!nativeMenu(e.target as Target, window.getSelection()?.toString() ?? '')) e.preventDefault()
  })
}

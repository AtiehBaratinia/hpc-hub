// Shortcuts, written once and shown per system: 'mod+shift+t' is Ctrl+Shift+T on Windows and Linux and ⇧⌘T on a
// Mac ("mod" is Ctrl there and ⌘ here). A key that differs per system is { windows, linux, macos }.
import { t } from '../../../i18n'
import { isMac } from '../platform'

export type Os = 'windows' | 'linux' | 'macos'
/** 'mod+shift+t', 'ctrl+`', 'f1', 'alt' (a lone Alt tap), 'mod+digits' (1 to 8), 'mod+click'. */
export type Spec = string
export type Keys = Spec | Partial<Record<Os, Spec>>

export const OS: Os = isMac ? 'macos' : /Windows/.test(navigator.userAgent) ? 'windows' : 'linux'

/** The spec on this system; undefined when the key isn't there. */
export function specFor(k: Keys | undefined, os: Os = OS): Spec | undefined {
  return k && typeof k === 'object' ? k[os] : k
}

function split(spec: Spec): { mods: Set<string>; key: string } {
  const parts = spec.split('+').map((p) => (p === '' ? '+' : p))
  const key = parts.pop() ?? ''
  return { mods: new Set(parts), key }
}

const WORDS: Record<string, () => string> = {
  esc: () => t('app.menu.keys.esc'), enter: () => t('app.menu.keys.enter'), space: () => t('app.menu.keys.space'),
  click: () => t('app.menu.keys.click'), digits: () => t('app.menu.keys.digits'), alt: () => t('app.menu.keys.alt'),
}
const MAC_KEYS: Record<string, string> = { esc: '⎋', enter: '↩', '=': '+', alt: '⌥' }

/** The key caps to show: ['Ctrl', 'Shift', 'T'] or ['⇧', '⌘', 'T']. */
export function keyParts(spec: Spec | undefined, os: Os = OS): string[] {
  if (!spec) return []
  const { mods, key } = split(spec)
  const out: string[] = []
  const name = (k: string) => WORDS[k]?.() ?? (os === 'macos' ? MAC_KEYS[k] : undefined) ?? k.toUpperCase()
  if (os === 'macos') {
    if (mods.has('ctrl')) out.push('⌃')
    if (mods.has('alt')) out.push('⌥')
    if (mods.has('shift')) out.push('⇧')
    if (mods.has('mod')) out.push('⌘')
    out.push(key === 'alt' ? '⌥' : name(key))
  } else {
    if (mods.has('mod') || mods.has('ctrl')) out.push(t('app.menu.keys.ctrl'))
    if (mods.has('alt')) out.push(t('app.menu.keys.alt'))
    if (mods.has('shift')) out.push(t('app.menu.keys.shift'))
    out.push(name(key))
  }
  return out
}

/** The shortcut as one piece of text, as a menu shows it: "Ctrl+Shift+T", "⇧⌘T". */
export function keyText(k: Keys | undefined, os: Os = OS): string {
  const parts = keyParts(specFor(k, os), os)
  return os === 'macos' ? parts.join('') : parts.join('+')
}

/** The key's place on the keyboard (KeyboardEvent.code), so a shortcut works with any layout (Persian too). */
function codeOf(key: string): string[] {
  if (/^[a-z]$/.test(key)) return [`Key${key.toUpperCase()}`]
  if (/^[0-9]$/.test(key)) return [`Digit${key}`, `Numpad${key}`]
  return ({ '=': ['Equal', 'NumpadAdd'], '-': ['Minus', 'NumpadSubtract'], '/': ['Slash', 'NumpadDivide'],
    ',': ['Comma'], '`': ['Backquote'], '.': ['Period'] } as Record<string, string[]>)[key] ?? []
}

export type KeyLike = { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean
  shiftKey: boolean }

/** Whether the key pressed is this shortcut, on this system. Modifiers must match exactly. */
export function matches(spec: Spec | undefined, e: KeyLike, os: Os = OS): boolean {
  if (!spec) return false
  const { mods, key } = split(spec)
  if (key === 'click' || key === 'digits' || key === 'alt') return false
  const ctrl = mods.has('ctrl') || (mods.has('mod') && os !== 'macos')
  const meta = mods.has('mod') && os === 'macos'
  if (e.ctrlKey !== ctrl || e.metaKey !== meta || e.altKey !== mods.has('alt') || e.shiftKey !== mods.has('shift')) {
    return false
  }
  if (/^f\d+$/.test(key)) return e.key.toLowerCase() === key
  return codeOf(key).includes(e.code ?? '') || e.key.toLowerCase() === key
}

const ACCEL_KEYS: Record<string, string> = { '=': 'Equal', '-': 'Minus', '/': 'Slash', ',': 'Comma', '`': 'Backquote',
  '.': 'Period' }

/** The macOS menu's accelerator for the spec ("CmdOrCtrl+Shift+T"), as Tauri's menu reads it; null for none. */
export function accelerator(spec: Spec | undefined): string | null {
  if (!spec) return null
  const { mods, key } = split(spec)
  if (key === 'click' || key === 'digits' || key === 'alt') return null
  const out: string[] = []
  if (mods.has('ctrl')) out.push('Ctrl')
  if (mods.has('alt')) out.push('Alt')
  if (mods.has('shift')) out.push('Shift')
  if (mods.has('mod')) out.push('CmdOrCtrl')
  out.push(ACCEL_KEYS[key] ?? key.toUpperCase())
  return out.join('+')
}

/** A made-up key press for the spec, as the page would get it (the menu's Find, Go to file, Terminal panel). */
export function keyEvent(spec: Spec, os: Os = OS): KeyboardEventInit {
  const { mods, key } = split(spec)
  const code = /^f\d+$/.test(key) ? key.toUpperCase() : codeOf(key)[0] ?? ''
  return { key: key.length === 1 ? (mods.has('shift') ? key.toUpperCase() : key) : key.toUpperCase(), code,
    ctrlKey: mods.has('ctrl') || (mods.has('mod') && os !== 'macos'), metaKey: mods.has('mod') && os === 'macos',
    altKey: mods.has('alt'), shiftKey: mods.has('shift'), bubbles: true, cancelable: true }
}

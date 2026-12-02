// The ☰ menu's state, outside React: the button may sit in the sidebar or in the page's top bar, the menu itself is
// drawn once over the window (AppMenu.tsx), and the key listener (AppKeys.tsx) opens and closes it.
import { useSyncExternalStore } from 'react'

import { inTauri, isMac } from '../platform'
import { opened, type Nav } from './nav'

/** Windows and Linux, and the plain-browser demo on any system: the ☰ button. The Mac app has its menu bar. */
export const hasMenuButton = !(isMac && inTauri)

type State = { nav: Nav | null; ring: boolean }  // ring: the button has the focus from an Alt tap (shows its ring)
let state: State = { nav: null, ring: false }
const subs = new Set<() => void>()
const set = (next: Partial<State>) => { state = { ...state, ...next }; subs.forEach((fn) => fn()) }

export const menuState = () => state
export const useMenuState = () =>
  useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn) }, () => state)
export const setNav = (nav: Nav | null) => set({ nav })
export const isOpen = () => state.nav !== null

/** The buttons on screen (the last one shown is the one used). */
const buttons: HTMLElement[] = []
export function addButton(el: HTMLElement): () => void {
  buttons.push(el)
  return () => { buttons.splice(buttons.indexOf(el), 1) }
}
export const button = (): HTMLElement | null => buttons[buttons.length - 1] ?? null

/** Where the focus was before the menu took it: a command goes back there (the editor, the terminal, a text box). */
let before: HTMLElement | null = null
export const focusBefore = (): HTMLElement | null => (before && document.contains(before) ? before : null)

/** Once: remembers the last thing focused outside the menu. */
export function trackFocus(): () => void {
  const onFocus = (e: FocusEvent) => {
    const el = e.target as HTMLElement | null
    if (el && el !== document.body && !el.closest?.('[data-app-menu]')) before = el
  }
  document.addEventListener('focusin', onFocus)
  return () => document.removeEventListener('focusin', onFocus)
}

/** The focus back where it was before the menu (or nowhere). */
export function restoreFocus() {
  const el = focusBefore()
  if (el) el.focus({ preventScroll: true })
  else (document.activeElement as HTMLElement | null)?.blur?.()
}

export function openMenu(kbd: boolean) {
  set({ nav: opened(kbd), ring: false })
}

/** Closed. refocus: the focus goes to the button, with its ring (Esc on the first level); else back where it was. */
export function closeMenu(refocus = false) {
  set({ nav: null, ring: refocus })
  if (refocus) button()?.focus({ preventScroll: true })
  else restoreFocus()
}

/** A lone Alt tap: the focus on the menu button, ringed, as in other apps. False when there is no button. */
export function focusButton(): boolean {
  const b = button()
  if (!b) return false
  set({ ring: true })
  b.focus({ preventScroll: true })
  return true
}

export const clearRing = () => { if (state.ring) set({ ring: false }) }

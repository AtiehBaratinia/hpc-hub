// The menu bar's state, outside React: the bar draws it (MenuBar.tsx) and the key listener (AppKeys.tsx) opens and
// closes it. The bar is optional (Settings > Advanced > Menu bar, off by default: 2026-12-02, the owner: "remove the
// hamburger, just keep the second design, but it should be optional").
import { useSyncExternalStore } from 'react'

import { inTauri, isMac } from '../platform'
import type { Nav } from './nav'

/** Windows and Linux, and the plain-browser demo on any system, can show the menu bar. The Mac app has the Mac's own
 *  menu bar instead, always. */
export const canShowMenuBar = !(isMac && inTauri)

type State = { nav: Nav | null; on: boolean }  // on: the Menu bar setting
let state: State = { nav: null, on: false }
const subs = new Set<() => void>()
const set = (next: Partial<State>) => { state = { ...state, ...next }; subs.forEach((fn) => fn()) }

export const menuState = () => state
export const useMenuState = () =>
  useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn) }, () => state)
export const setNav = (nav: Nav | null) => set({ nav })
export const isOpen = () => state.nav !== null

/** Settings > Advanced > Menu bar (preferences menu_bar). Turned off, an open menu closes. */
export function setMenuBar(on: boolean) {
  if (on === state.on) return
  set(on ? { on } : { on, nav: null })
}
/** The bar is on screen: the setting is on, on a system that can show it. */
export const menuBarShown = () => state.on && canShowMenuBar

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

/** Closed; the focus goes back where it was. */
export function closeMenu() {
  set({ nav: null })
  restoreFocus()
}

/** A lone Alt tap with the bar on: File gets the focus (lit, no menu open yet), as in other apps. */
export function focusBar(): boolean {
  if (!menuBarShown()) return false
  set({ nav: { trail: [0], depth: 1, level: 0, kbd: true } })
  return true
}

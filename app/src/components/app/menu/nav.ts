// Moving through the menu bar with the mouse and the keys: which menu of the bar is lit, which item is lit in each
// open menu, how deep it is open. Plain functions over the rows (commands.ts menuRows: File, Edit, View, Go, Help,
// each with its items), so the moves are tested without a screen.
import type { Row } from './commands'

/** trail: the lit index on each level (level 0 is the bar itself; -1: none); depth: how many levels show (1: only the
 *  bar, a menu of it lit; 2: its menu open; 3: a submenu like Theme open); level: where the keys act; kbd: moved
 *  with the keys (the menus' first letters are underlined then). */
export type Nav = { trail: number[]; depth: number; level: number; kbd: boolean }

export type Item = Extract<Row, { kind: 'item' }>

export const usable = (r: Row | undefined): r is Item => !!r && r.kind === 'item' && !r.off

/** The rows on level L (0: the bar's menus). */
export function rowsAt(rows: Row[], nav: Nav, L: number): Row[] {
  let at = rows
  for (let l = 0; l < L; l++) {
    const r = at[nav.trail[l]]
    if (!r || r.kind !== 'item' || !r.sub) return []
    at = r.sub
  }
  return at
}

/** The first item that can be picked, from `from` on in direction dir (wrapping); -1 when there is none. */
export function firstUsable(rows: Row[], from: number, dir: 1 | -1): number {
  for (let n = 0, i = from; n < rows.length; n++, i = (i + dir + rows.length) % rows.length) {
    if (usable(rows[i])) return i
  }
  return -1
}

/** Menu i of the bar open. By the keys its first item is lit (its last: from the end), by the mouse none is. */
export function openTop(rows: Row[], nav: Nav | null, i: number, byKey: boolean, fromEnd = false): Nav {
  const r = rows[i]
  const sub = r?.kind === 'item' ? r.sub ?? [] : []
  const lit = !byKey ? -1 : fromEnd ? firstUsable(sub, sub.length - 1, -1) : firstUsable(sub, 0, 1)
  return { trail: [i, lit], depth: 2, level: byKey ? 1 : 0, kbd: !!nav?.kbd || byKey }
}

/** A click on menu i of the bar: it opens, or closes when it is the one open. */
export function clickTop(rows: Row[], nav: Nav | null, i: number): Nav | null {
  return nav && nav.depth > 1 && nav.trail[0] === i ? null : openTop(rows, nav, i, false)
}

/** The mouse over menu i of the bar: while a menu is open, that one opens instead, as in VS Code. */
export function hoverTop(rows: Row[], nav: Nav, i: number): Nav {
  return nav.depth > 1 && nav.trail[0] !== i ? openTop(rows, nav, i, false) : nav
}

/** The mouse is over item i of an open menu (level L, 1 or more): it lights, and its own menu opens. */
export function point(rows: Row[], nav: Nav, L: number, i: number): Nav {
  const r = rowsAt(rows, nav, L)[i]
  if (!r || r.kind !== 'item') return nav
  const depth = r.sub && !r.off ? L + 2 : L + 1
  const trail = nav.trail.slice(0, L)
  trail[L] = i
  if (depth > L + 1) trail[L + 1] = -1
  return { ...nav, trail, depth, level: L }
}

/** nav: what is open next (null: the menu closed); run: the command picked. */
export type Step = { nav: Nav | null; run?: string }

/** Item i of level L is picked: one with a menu of its own opens it, any other runs (and the menu closes). */
export function choose(rows: Row[], nav: Nav, L: number, i: number, byKey: boolean): Step {
  const r = rowsAt(rows, nav, L)[i]
  if (!usable(r)) return { nav }
  if (!r.sub) return { nav: null, run: r.id }
  const trail = nav.trail.slice(0, L)
  trail[L] = i
  trail[L + 1] = byKey ? firstUsable(r.sub, 0, 1) : -1
  return { nav: { ...nav, trail, depth: L + 2, level: byKey ? L + 1 : L, kbd: nav.kbd || byKey } }
}

const back = (nav: Nav, L: number): Nav => ({ ...nav, level: L - 1, depth: L, trail: nav.trail.slice(0, L) })
const letter = (key: string) => key.length === 1 && /\p{L}/u.test(key)

/** A key pressed while the bar has the focus or one of its menus is open.
 *  On the bar: Left and Right move along it (the open menu follows), Down, Enter or Space open, Up opens at the end,
 *  F, E, V, G or H open that menu. In a menu: Up and Down move, Enter, Space or Right open or run, Left and Right on an
 *  item with no menu of its own go to the menu beside, Esc goes back a level (closes from the first), a letter jumps.
 *  Tab closes. */
export function press(rows: Row[], nav: Nav, key: string): Step {
  const L = nav.level
  const kbd: Nav = { ...nav, kbd: true }
  const top = nav.trail[0] ?? 0
  const beside = (dir: 1 | -1) => (top + dir + rows.length) % rows.length
  if (key === 'Tab') return { nav: null }
  if (L === 0) {
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      const i = beside(key === 'ArrowRight' ? 1 : -1)
      return { nav: nav.depth > 1 ? openTop(rows, kbd, i, true) : { ...kbd, trail: [i], depth: 1 } }
    }
    if (key === 'ArrowDown' || key === 'Enter' || key === ' ') return { nav: openTop(rows, kbd, top, true) }
    if (key === 'ArrowUp') return { nav: openTop(rows, kbd, top, true, true) }
    if (key === 'Escape') return { nav: null }
    if (letter(key)) {
      const i = rows.findIndex((r) => usable(r) && r.label.toLowerCase().startsWith(key.toLowerCase()))
      return { nav: i < 0 ? kbd : openTop(rows, kbd, i, true) }
    }
    return { nav: kbd }
  }
  const items = rowsAt(rows, nav, L)
  const cur = nav.trail[L] ?? -1
  const r = items[cur]
  const opens = r?.kind === 'item' && !!r.sub && !r.off
  if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
    const dir = key === 'ArrowDown' || key === 'Home' ? 1 : -1
    const from = key === 'Home' ? 0 : key === 'End' ? items.length - 1
      : cur < 0 ? (dir > 0 ? 0 : items.length - 1) : (cur + dir + items.length) % items.length
    const trail = nav.trail.slice(0, L)
    trail[L] = firstUsable(items, from, dir)
    return { nav: { ...kbd, trail, depth: L + 1 } }
  }
  if (key === 'ArrowRight' && !opens) return { nav: openTop(rows, kbd, beside(1), true) }
  if (key === 'ArrowLeft') return { nav: L === 1 ? openTop(rows, kbd, beside(-1), true) : back(kbd, L) }
  if (key === 'ArrowRight' || key === 'Enter' || key === ' ') return cur >= 0 ? choose(rows, kbd, L, cur, true) : { nav: kbd }
  if (key === 'Escape') return L > 1 ? { nav: back(kbd, L) } : { nav: null }
  if (letter(key)) {
    const i = items.findIndex((x) => usable(x) && x.label.toLowerCase().startsWith(key.toLowerCase()))
    if (i < 0) return { nav: kbd }
    const trail = nav.trail.slice(0, L)
    trail[L] = i
    return { nav: { ...kbd, trail, depth: L + 1 } }
  }
  return { nav: kbd }
}

/** What a lone Alt tap does: with the menu bar on, File gets the focus (or an open menu closes); with it off nothing
 *  happens (the focus stays where it is), and over a window (a dialog) nothing either. */
export function altTapDoes(barShown: boolean, open: boolean, windowOpen: boolean): 'focus' | 'close' | 'nothing' {
  if (!barShown) return 'nothing'
  if (open) return 'close'
  return windowOpen ? 'nothing' : 'focus'
}

/** A lone Alt tap: Alt pressed and let go with no other key between (Alt+B in a terminal is not one). */
export function altTap() {
  let armed = false
  return {
    down(e: { key: string; repeat?: boolean; ctrlKey: boolean; shiftKey: boolean; metaKey: boolean }) {
      if (e.key === 'Alt') { if (!e.repeat) armed = !e.ctrlKey && !e.shiftKey && !e.metaKey }
      else armed = false
    },
    /** True when this key going up ends a lone tap. */
    up(e: { key: string }): boolean {
      if (e.key !== 'Alt') return false
      const was = armed
      armed = false
      return was
    },
    cancel() { armed = false },
  }
}

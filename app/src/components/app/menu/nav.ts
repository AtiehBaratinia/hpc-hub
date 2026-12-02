// Moving through the ☰ menu with the mouse and the keys: which item is lit on each level, how deep it is open. Plain
// functions over the rows (commands.ts menuRows), so the moves are tested without a screen.
import type { Row } from './commands'

/** trail: the lit item's index on each level (-1: none); depth: how many levels show; level: where the keys act;
 *  kbd: opened or moved with the keys (the menus' first letters are underlined then). */
export type Nav = { trail: number[]; depth: number; level: number; kbd: boolean }

export type Item = Extract<Row, { kind: 'item' }>

export const usable = (r: Row | undefined): r is Item => !!r && r.kind === 'item' && !r.off

/** The rows on level L. */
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

/** Just opened: by the keys, the first menu is lit; by the mouse, nothing is. */
export const opened = (kbd: boolean): Nav => ({ trail: [kbd ? 0 : -1], depth: 1, level: 0, kbd })

/** The mouse is over item i of level L: it lights, and its own menu opens. */
export function point(rows: Row[], nav: Nav, L: number, i: number): Nav {
  const r = rowsAt(rows, nav, L)[i]
  if (!r || r.kind !== 'item') return nav
  const depth = r.sub && !r.off ? L + 2 : L + 1
  const trail = nav.trail.slice(0, L)
  trail[L] = i
  if (depth > L + 1) trail[L + 1] = -1
  return { ...nav, trail, depth, level: L }
}

export type Step = { nav: Nav | null; run?: string; refocus?: boolean }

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

/** A key pressed while the menu is open. Arrows move, Enter or Space or Right open or run, Left or Esc go back a level
 *  (Esc on the first closes and puts the focus on the menu button), Tab closes, a letter jumps to the item it starts. */
export function press(rows: Row[], nav: Nav, key: string): Step {
  const L = nav.level
  const items = rowsAt(rows, nav, L)
  const cur = nav.trail[L] ?? -1
  const kbd = { ...nav, kbd: true }
  if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
    const dir = key === 'ArrowDown' || key === 'Home' ? 1 : -1
    const from = key === 'Home' ? 0 : key === 'End' ? items.length - 1
      : cur < 0 ? (dir > 0 ? 0 : items.length - 1) : (cur + dir + items.length) % items.length
    const trail = nav.trail.slice(0, L)
    trail[L] = firstUsable(items, from, dir)
    return { nav: { ...kbd, trail, depth: L + 1 } }
  }
  if (key === 'ArrowRight' || key === 'Enter' || key === ' ') {
    const r = items[cur]
    if (key === 'ArrowRight' && !(r?.kind === 'item' && r.sub)) return { nav: kbd }
    return cur >= 0 ? choose(rows, kbd, L, cur, true) : { nav: kbd }
  }
  if (key === 'ArrowLeft') return { nav: L > 0 ? back(kbd, L) : kbd }
  if (key === 'Escape') return L > 0 ? { nav: back(kbd, L) } : { nav: null, refocus: true }
  if (key === 'Tab') return { nav: null }
  if (key.length === 1 && /\p{L}/u.test(key)) {
    const k = key.toLowerCase()
    const i = items.findIndex((r) => usable(r) && r.label.toLowerCase().startsWith(k))
    if (i < 0) return { nav: kbd }
    if (L === 0) return choose(rows, kbd, 0, i, true)
    const trail = nav.trail.slice(0, L)
    trail[L] = i
    return { nav: { ...kbd, trail, depth: L + 1 } }
  }
  return { nav: kbd }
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

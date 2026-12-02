// The menu bar on Windows and Linux (and the plain-browser demo), when Settings > Advanced > Menu bar is on: a thin bar
// across the top of the window with the app's icon, then File, Edit, View, Go and Help, like VS Code (2026-12-02,
// hpc-hub-review/mockups/menu-bar-option.html). Click a menu to open it; while one is open, pointing at another opens
// that one; Esc or a click outside closes. The empty part of the bar moves the window.
import { Check, ChevronRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import icon from '../../../../src-tauri/icons/32x32.png'
import { t } from '../../../i18n'
import { useDrag } from '../../useDrag'
import type { Row } from './commands'
import { choose, clickTop, hoverTop, point, press, rowsAt, type Nav, type Step } from './nav'
import { closeMenu, menuState, setNav, useMenuState } from './store'

let rowsNow: Row[] = []  // the menus as the bar last drew them
let runner: (id: string) => void = () => {}

/** The menu's next state, or it closes and runs the item picked. */
function step(s: Step) {
  if (s.nav) { setNav(s.nav); return }
  closeMenu()
  if (s.run) runner(s.run)
}

export function MenuBar({ rows, onRun }: { rows: Row[]; onRun: (id: string) => void }) {
  const { nav } = useMenuState()
  const drag = useDrag()
  useLayoutEffect(() => { runner = onRun; rowsNow = rows })
  const tops = useRef<(HTMLButtonElement | null)[]>([])

  // while the bar has the focus or a menu is open, it takes the keys: before the page and the terminal
  const live = nav !== null
  useEffect(() => {
    if (!live) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Alt' || e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') return  // an Alt tap closes it (AppKeys)
      e.preventDefault()
      e.stopPropagation()
      const now = menuState().nav
      if (now) step(press(rowsNow, now, e.key))
    }
    const away = () => closeMenu()
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', away)
    window.addEventListener('resize', away)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', away)
      window.removeEventListener('resize', away)
    }
  }, [live])

  // the lit menu of the bar has the focus while nothing in its menu is lit (screen readers read it)
  useLayoutEffect(() => {
    if (nav && nav.level === 0) tops.current[nav.trail[0]]?.focus({ preventScroll: true })
  })

  const open = !!nav && nav.depth > 1
  return (
    <div data-app-menu role="menubar" aria-label={t('app.menu.bar')} {...drag}
      className={`flex h-8 shrink-0 items-center gap-0.5 border-b border-line bg-sidebar px-2 ${open ? 'relative z-[60]' : ''}`}>
      <img src={icon} alt="" data-drag className="mr-2 size-[18px] shrink-0" draggable={false} />
      {rows.map((r, i) => r.kind === 'item' && (
        <button key={r.id} ref={(el) => { tops.current[i] = el }} type="button" role="menuitem" data-top={i}
          aria-haspopup="menu" aria-expanded={!!nav && nav.trail[0] === i && nav.depth > 1}
          tabIndex={-1} style={{ outline: 'none' }}
          onMouseDown={(e) => e.preventDefault()}  // the focus stays where you were working
          onClick={() => setNav(clickTop(rowsNow, menuState().nav, i))}
          onMouseEnter={() => { const now = menuState().nav; if (now) setNav(hoverTop(rowsNow, now, i)) }}
          className={`rounded-md px-2 py-0.5 text-[13.5px] hover:bg-hover ${
            nav?.trail[0] === i ? (nav.level === 0 && nav.kbd ? 'bg-hover ring-2 ring-focus' : 'bg-hover') : ''}`}>
          {nav?.kbd ? <><u className="underline-offset-2">{r.label.slice(0, 1)}</u>{r.label.slice(1)}</> : r.label}
        </button>
      ))}
      {open && createPortal(
        <div data-app-menu className="fixed inset-0 z-50" onMouseDown={() => closeMenu()}
          onContextMenu={(e) => { e.preventDefault(); closeMenu() }}>
          <Panels rows={rows} nav={nav} />
        </div>, document.body)}
    </div>
  )
}

function Panels({ rows, nav }: { rows: Row[]; nav: Nav }) {
  const panels = useRef<(HTMLDivElement | null)[]>([])
  // where each menu goes: the first under its name in the bar, each next one to the right of the item that opened it
  // (to the left when there is no room), all kept inside the window
  useLayoutEffect(() => {
    let prev: HTMLDivElement | null = null
    for (let L = 1; L < nav.depth; L++) {
      const p = panels.current[L]
      if (!p) break
      let left: number
      let top: number
      if (!prev) {
        const at = document.querySelector<HTMLElement>(`[role="menubar"] [data-top="${nav.trail[0]}"]`)?.getBoundingClientRect()
        left = at ? at.left : 8
        top = at ? at.bottom + 2 : 32
      } else {
        const row = prev.querySelector<HTMLElement>(`[data-i="${nav.trail[L - 1]}"]`)
        left = prev.offsetLeft + prev.offsetWidth + 2
        top = prev.offsetTop + (row?.offsetTop ?? 0) - 4
        if (left + p.offsetWidth > innerWidth - 6) left = prev.offsetLeft - p.offsetWidth - 2
      }
      left = Math.max(4, Math.min(left, innerWidth - p.offsetWidth - 4))
      if (top + p.offsetHeight > innerHeight - 8) top = Math.max(8, innerHeight - 8 - p.offsetHeight)
      p.style.left = `${left}px`
      p.style.top = `${top}px`
      p.style.visibility = 'visible'
      prev = p
    }
    // the lit item has the focus (screen readers read it)
    if (nav.level > 0) panels.current[nav.level]?.querySelector<HTMLElement>(`[data-i="${nav.trail[nav.level]}"]`)
      ?.focus({ preventScroll: true })
  })
  return (
    <>
      {Array.from({ length: nav.depth - 1 }, (_, k) => {
        const L = k + 1
        const items = rowsAt(rows, nav, L)
        const gutter = items.some((r) => r.kind === 'item' && r.checked !== undefined)
        return (
          <div key={`${L}:${nav.trail.slice(0, L).join('.')}`} ref={(el) => { panels.current[L] = el }}
            role="menu" tabIndex={-1} onMouseDown={(e) => e.stopPropagation()}
            style={{ visibility: 'hidden', outline: 'none' }}  // the lit row shows where you are, not a ring
            className="menu-in fixed min-w-[250px] rounded-[10px] border border-line bg-raised p-1 text-text
              shadow-[var(--shadow-menu)]">
            {items.map((r, i) => r.kind === 'sep'
              ? <div key={i} role="separator" className="mx-1.5 my-1 h-px bg-line" />
              : <MenuRow key={i} row={r} L={L} i={i} nav={nav} rows={rows} gutter={gutter} />)}
          </div>
        )
      })}
    </>
  )
}

function MenuRow({ row: r, L, i, nav, rows, gutter }:
  { row: Extract<Row, { kind: 'item' }>; L: number; i: number; nav: Nav; rows: Row[]; gutter: boolean }) {
  const lit = nav.trail[L] === i
  const open = lit && !!r.sub && nav.depth > L + 1
  const role = r.checked === undefined ? 'menuitem' : r.radio ? 'menuitemradio' : 'menuitemcheckbox'
  return (
    <button type="button" role={role} data-i={i} tabIndex={-1} style={{ outline: 'none' }}
      aria-checked={r.checked === undefined ? undefined : r.checked} aria-disabled={r.off || undefined}
      aria-haspopup={r.sub ? 'menu' : undefined} aria-expanded={r.sub ? open : undefined}
      onMouseEnter={() => { const now = menuState().nav; if (now) setNav(point(rows, now, L, i)) }}
      onClick={(e) => { e.stopPropagation(); const now = menuState().nav; if (now) step(choose(rows, now, L, i, false)) }}
      className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13.5px] whitespace-nowrap ${
        open ? 'bg-selected' : lit && !r.off ? 'bg-pressed' : ''} ${r.off ? 'cursor-default text-faint' : ''} ${
        r.danger && !r.off ? 'text-bad' : ''} ${r.strong ? 'font-semibold' : ''}`}>
      {gutter && <span className="grid w-4 shrink-0 place-items-center">
        {r.checked && (r.radio ? <span className="size-2 rounded-full bg-current" /> : <Check size={14} />)}</span>}
      <span className="flex-1">{r.label}</span>
      {r.keys && <span className={`ml-6 text-[12.5px] tabular-nums ${r.off ? 'text-faint' : 'text-dim'}`}>{r.keys}</span>}
      {r.sub && <ChevronRight size={14} className="-mr-1 ml-5 shrink-0 text-dim" />}
    </button>
  )
}

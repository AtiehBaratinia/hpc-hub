// The ☰ menu on Windows and Linux (and in the plain-browser demo): a button left of "HPC Hub" (in the page's top bar
// while the sidebar is hidden), and its menus in the app's own menu look, each opening to the right.
import { Check, ChevronRight, Menu } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent as ReactKey } from 'react'
import { createPortal } from 'react-dom'

import { t } from '../../../i18n'
import type { Row } from './commands'
import { choose, point, press, rowsAt, type Nav, type Step } from './nav'
import { addButton, clearRing, closeMenu, menuState, openMenu, restoreFocus, setNav, useMenuState } from './store'

let rowsNow: Row[] = []  // the menu as MenuLayer last drew it
let runner: (id: string) => void = () => {}

/** The ☰ button. The menu itself is drawn by MenuLayer. */
export function MenuButton() {
  const { nav, ring } = useMenuState()
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => (ref.current ? addButton(ref.current) : undefined), [])
  const key = (e: ReactKey) => {
    if (menuState().nav) return  // the open menu takes the keys (MenuLayer)
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); openMenu(true); return }
    if (e.key === 'Escape') { e.preventDefault(); clearRing(); restoreFocus(); return }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const rows = rowsNow
      const i = rows.findIndex((r) => r.kind === 'item' && r.label.toLowerCase().startsWith(e.key.toLowerCase()))
      if (i < 0) return
      e.preventDefault()
      openMenu(true)
      step(choose(rows, menuState().nav!, 0, i, true))
    }
  }
  return (
    <button ref={ref} type="button" data-app-menu aria-label={t('app.menu.button')} title={t('app.menu.buttonTip')}
      aria-haspopup="menu" aria-expanded={!!nav}
      onMouseDown={(e) => e.preventDefault()}  // the focus stays where you were working
      onClick={() => (menuState().nav ? closeMenu() : openMenu(false))}
      onKeyDown={key} onBlur={clearRing}
      className={`grid size-8 shrink-0 place-items-center rounded-md text-dim hover:bg-hover hover:text-text ${
        nav ? 'bg-selected text-text' : ''} ${ring ? 'outline-2 outline-offset-2 outline-focus' : ''}`}>
      <Menu size={16} />
    </button>
  )
}

/** The menu's next state, or it closes and runs the item picked. */
function step(s: Step) {
  if (s.nav) { setNav(s.nav); return }
  closeMenu(!!s.refocus)
  if (s.run) runner(s.run)
}

/** The open menu, drawn over the window. While it is open it takes the keys: arrows, Enter, Esc, letters. */
export function MenuLayer({ rows, onRun }: { rows: Row[]; onRun: (id: string) => void }) {
  const { nav } = useMenuState()
  useLayoutEffect(() => { runner = onRun; rowsNow = rows })

  useEffect(() => {
    if (!nav) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Alt' || e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') return  // an Alt tap closes it (AppKeys)
      e.preventDefault()
      e.stopPropagation()
      const now = menuState().nav
      if (now) step(press(rowsNow, now, e.key))
    }
    const away = () => closeMenu()
    window.addEventListener('keydown', key, true)  // before the page and the terminal
    window.addEventListener('blur', away)
    window.addEventListener('resize', away)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', away)
      window.removeEventListener('resize', away)
    }
  }, [nav !== null])  // eslint-disable-line react-hooks/exhaustive-deps

  if (!nav) return null
  return createPortal(
    <div data-app-menu className="fixed inset-0 z-50" onMouseDown={() => closeMenu()}
      onContextMenu={(e) => { e.preventDefault(); closeMenu() }}>
      <Panels rows={rows} nav={nav} />
    </div>, document.body)
}

function Panels({ rows, nav }: { rows: Row[]; nav: Nav }) {
  const panels = useRef<(HTMLDivElement | null)[]>([])
  // where each level goes: the first under the button, each next one to the right of the item that opened it (to the
  // left when there is no room), all kept inside the window
  useLayoutEffect(() => {
    const b = document.querySelector<HTMLElement>('button[data-app-menu][aria-expanded="true"]')
    const at = b?.getBoundingClientRect()
    let prev: HTMLDivElement | null = null
    for (let L = 0; L < nav.depth; L++) {
      const p = panels.current[L]
      if (!p) break
      let left: number
      let top: number
      if (L === 0 || !prev) {
        left = at ? at.left : 8
        top = at ? at.bottom + 4 : 48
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
    const lit = panels.current[nav.level]?.querySelector<HTMLElement>(`[data-i="${nav.trail[nav.level]}"]`)
    ;(lit ?? panels.current[0])?.focus({ preventScroll: true })
  })
  return (
    <>
      {Array.from({ length: nav.depth }, (_, L) => {
        const items = rowsAt(rows, nav, L)
        const gutter = items.some((r) => r.kind === 'item' && r.checked !== undefined)
        return (
          <div key={`${L}:${nav.trail.slice(0, L).join('.')}`} ref={(el) => { panels.current[L] = el }}
            role="menu" tabIndex={-1} onMouseDown={(e) => e.stopPropagation()}
            style={{ visibility: 'hidden', outline: 'none' }}  // the lit row shows where you are, not a ring
            className="menu-in fixed min-w-[200px] rounded-lg bg-raised py-1 text-text shadow-[var(--shadow-menu)]
              outline-none">
            {items.map((r, i) => r.kind === 'sep'
              ? <div key={i} role="separator" className="my-1 h-px bg-line" />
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
  const mnemonic = nav.kbd && L === 0
  return (
    <button type="button" role={role} data-i={i} tabIndex={-1} style={{ outline: 'none' }}
      aria-checked={r.checked === undefined ? undefined : r.checked} aria-disabled={r.off || undefined}
      aria-haspopup={r.sub ? 'menu' : undefined} aria-expanded={r.sub ? open : undefined}
      onMouseEnter={() => { const now = menuState().nav; if (now) setNav(point(rows, now, L, i)) }}
      onClick={(e) => { e.stopPropagation(); const now = menuState().nav; if (now) step(choose(rows, now, L, i, false)) }}
      className={`flex h-9 w-full items-center gap-2.5 px-3 text-left whitespace-nowrap outline-none ${
        open ? 'bg-selected' : lit && !r.off ? 'bg-pressed' : ''} ${r.off ? 'cursor-default text-faint' : ''} ${
        r.danger && !r.off ? 'text-bad' : ''} ${r.strong ? 'font-semibold' : ''}`}>
      {gutter && <span className="grid w-4 shrink-0 place-items-center">
        {r.checked && (r.radio ? <span className="size-2 rounded-full bg-current" /> : <Check size={14} />)}</span>}
      <span className="flex-1">
        {mnemonic ? <><u className="underline-offset-2">{r.label.slice(0, 1)}</u>{r.label.slice(1)}</> : r.label}
      </span>
      {r.keys && <span className={`ml-7 text-[13px] tabular-nums ${r.off ? 'text-faint' : 'text-dim'}`}>{r.keys}</span>}
      {r.sub && <ChevronRight size={14} className="-mr-1 ml-5 shrink-0 text-dim" />}
    </button>
  )
}

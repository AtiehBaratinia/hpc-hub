// The app menu (2026-12-02 mockups app-menu.html and menu-bar-option.html): one list of commands for the optional
// menu bar, the Mac's menu bar, the keys and the Keyboard shortcuts window; grey items; a lone Alt tap; moving through
// the bar with the mouse and the keys.
import { describe, expect, it, vi } from 'vitest'

import { en } from '../../../i18n'
import dialogSource from './ShortcutsDialog.tsx?raw'
import keysSource from '../AppKeys.tsx?raw'
import appSource from '../../../App.tsx?raw'
import prefsSource from '../Preferences.tsx?raw'
import sidebarSource from '../../Sidebar.tsx?raw'
import headerSource from '../../HeaderBar.tsx?raw'

vi.mock('../platform', () => ({ inTauri: false, isMac: false }))
vi.mock('../../../theme', () => ({
  THEMES: ['system', 'light', 'dark', 'charcoal', 'daylight', 'frost', 'dusk', 'sand'].map((id) => ({ id })),
}))

const { COMMANDS, GO_PAGES, MAC_MENU, SHORTCUT_ORDER, WIN_MENU, command, commandFor, macMenu, menuRows, searchShortcuts,
  shortcutGroups } = await import('./commands')
const { accelerator, keyParts, keyText, matches, specFor } = await import('./keys')
const { altTap, altTapDoes, choose, clickTop, hoverTop, openTop, point, press, rowsAt } = await import('./nav')
const store = await import('./store')
type MenuContext = import('./commands').MenuContext
type Node = import('./commands').Node
type Row = import('./commands').Row
type NativeItem = import('./commands').NativeItem
type Os = import('./keys').Os
type Nav = import('./nav').Nav

const OSES: Os[] = ['windows', 'linux', 'macos']
const ctx = (more: Partial<MenuContext> = {}): MenuContext => ({ os: 'windows', page: 'clusters', sidebar: true,
  monitorBar: true, appearance: 'system', update: { kind: 'idle' }, papers: false, menuBar: false, ...more })
/** The bar with File lit (a lone Alt tap), nothing open. */
const onBar: Nav = { trail: [0], depth: 1, level: 0, kbd: true }

/** Whether the words file has this key (t() would quietly show the key itself). */
function inWords(key: string): boolean {
  let at: unknown = en
  for (const part of key.split('.')) {
    if (at === null || typeof at !== 'object') return false
    at = (at as Record<string, unknown>)[part]
  }
  return typeof at === 'string'
}

const press_ = (k: string, more: Partial<{ code: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean
  shiftKey: boolean }> = {}) => ({ key: k, code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
  ...more })
const ctrl = (k: string, code: string, shiftKey = false) => press_(k, { code, ctrlKey: true, shiftKey })

function ids(nodes: Node[]): string[] {
  return nodes.flatMap((n) => (typeof n === 'string' ? (n === '-' ? [] : [n])
    : 'native' in n ? [] : ids(n.items)))
}
function subs(nodes: Node[]): string[] {
  return nodes.flatMap((n) => (typeof n === 'object' && 'sub' in n ? [n.sub, ...(n.mac ? [n.mac] : []), ...subs(n.items)]
    : []))
}
const item = (rows: Row[], label: string) => rows.find((r) => r.kind === 'item' && r.label === label) as
  Extract<Row, { kind: 'item' }> | undefined
const top = (rows: Row[], label: string) => item(rows, label)!.sub!

describe('the command list', () => {
  it('has each command once, and the menus name only commands in it', () => {
    const all = COMMANDS.map((c) => c.id)
    expect(new Set(all).size).toBe(all.length)
    for (const id of [...ids(WIN_MENU), ...ids(MAC_MENU)]) expect(command(id), id).toBeDefined()
  })

  it('every name, Mac name, shortcut name and menu title is in the words file', () => {
    for (const c of COMMANDS) {
      for (const key of [c.label, c.mac, c.short]) if (key) expect(inWords(key), `${c.id}: ${key}`).toBe(true)
      expect(c.label || c.short, c.id).toBeTruthy()
    }
    for (const key of [...subs(WIN_MENU), ...subs(MAC_MENU)]) expect(inWords(key), key).toBe(true)
    // the dynamic ones
    for (const g of ['general', 'pagesView', 'terminals', 'agentChats', 'code', 'files', 'readers', 'papers']) {
      expect(inWords(`app.menu.groups.${g}`), g).toBe(true)
    }
    for (const k of ['ctrl', 'shift', 'alt', 'esc', 'enter', 'space', 'click', 'digits']) {
      expect(inWords(`app.menu.keys.${k}`), k).toBe(true)
    }
  })

  it.each(OSES)('no two of the app\'s commands share a shortcut on %s, nor take the text keys', (os) => {
    const seen = new Map<string, string>()
    for (const c of COMMANDS.filter((x) => (x.owner ?? 'app') !== 'page')) {
      for (const k of [c.keys, ...(c.also ?? [])]) {
        const spec = specFor(k, os)
        if (!spec) continue
        expect(seen.get(spec), `${spec}: ${c.id} and ${seen.get(spec)}`).toBeUndefined()
        seen.set(spec, c.id)
      }
    }
  })

  it('keeps off Ctrl+B and Ctrl+\\ (tmux and shells use them)', () => {
    for (const os of OSES) for (const c of COMMANDS.filter((x) => (x.owner ?? 'app') === 'app')) {
      expect(['mod+b', 'ctrl+b', 'mod+\\', 'ctrl+\\']).not.toContain(specFor(c.keys, os))
    }
  })

  it('the new shortcuts the owner took: Ctrl+1 to 8, Ctrl+Shift+T and B, Ctrl+/, F1, zoom; Cmd on a Mac', () => {
    expect(GO_PAGES.filter((g) => g.key).map((g) => keyText(command(`go.${g.page}`)!.keys, 'windows')))
      .toEqual(['Ctrl+1', 'Ctrl+2', 'Ctrl+3', 'Ctrl+4', 'Ctrl+5', 'Ctrl+6', 'Ctrl+7', 'Ctrl+8'])
    expect(keyText(command('file.newTerminal')!.keys, 'linux')).toBe('Ctrl+Shift+T')
    expect(keyText(command('file.newTerminal')!.keys, 'macos')).toBe('⇧⌘T')
    expect(keyText(command('view.sidebar')!.keys, 'windows')).toBe('Ctrl+Shift+B')
    expect(keyText(command('view.sidebar')!.keys, 'macos')).toBe('⌃⌘S')
    expect(keyText(command('help.shortcuts')!.keys, 'windows')).toBe('Ctrl+/')
    expect(keyText(command('help.docs')!.keys, 'linux')).toBe('F1')
    expect(keyText(command('view.zoomIn')!.keys, 'windows')).toBe('Ctrl+=')
    expect(keyText(command('view.zoomOut')!.keys, 'macos')).toBe('⌘-')
    expect(keyText(command('edit.redo')!.keys, 'windows')).toBe('Ctrl+Y')
    expect(keyText(command('edit.redo')!.keys, 'linux')).toBe('Ctrl+Shift+Z')
  })
})

describe('grey items', () => {
  const off = (id: string, page: MenuContext['page']) => !!command(id)!.off?.(ctx({ page }))
  it('Find only on pages that have one (Agents, Code, Terminals)', () => {
    for (const p of ['agents', 'code', 'terminals'] as const) expect(off('edit.find', p), p).toBe(false)
    for (const p of ['clusters', 'projects', 'jobs', 'usage', 'files'] as const) expect(off('edit.find', p), p).toBe(true)
  })
  it("a terminal's copy and paste where terminals are (Terminals, Code's panel)", () => {
    for (const id of ['edit.termCopy', 'edit.termPaste']) {
      expect(off(id, 'terminals')).toBe(false)
      expect(off(id, 'code')).toBe(false)
      expect(off(id, 'jobs')).toBe(true)
    }
  })
  it('the Terminal panel and Go to file only in Code', () => {
    for (const id of ['view.terminalPanel', 'go.file']) {
      expect(off(id, 'code')).toBe(false)
      expect(off(id, 'terminals')).toBe(true)
      expect(off(id, 'clusters')).toBe(true)
    }
  })
  it('the menu shows them grey, and the keys pass over them', () => {
    const edit = top(menuRows(ctx({ page: 'clusters' })), 'Edit')
    expect(item(edit, 'Find…')!.off).toBe(true)
    expect(item(top(menuRows(ctx({ page: 'agents' })), 'Edit'), 'Find…')!.off).toBe(false)
    const n = openTop(menuRows(ctx()), null, 1, true)  // Edit, by the keys
    const rows = menuRows(ctx())
    let at = n
    const seen: string[] = []
    for (let k = 0; k < 12; k++) {
      at = press(rows, at, 'ArrowDown').nav!
      const r = rowsAt(rows, at, 1)[at.trail[1]]
      if (r.kind === 'item') seen.push(r.label)
    }
    expect(seen).not.toContain('Find…')
    expect(seen).not.toContain('Copy in a terminal')
  })
})

describe('the menu bar (Windows and Linux)', () => {
  const rows = menuRows(ctx())
  it('File, Edit, View, Go, Help, as in the mockup', () => {
    expect(rows.map((r) => r.kind === 'item' && r.label)).toEqual(['File', 'Edit', 'View', 'Go', 'Help'])
    const file = top(rows, 'File').map((r) => (r.kind === 'item' ? r.label : '-'))
    expect(file).toEqual(['New terminal', 'Start agent…', 'New project…', 'Get a compute node…', '-',
      'Export settings and logins…', 'Import from a backup…', '-', 'Settings…', '-', 'Disconnect all and quit', 'Quit'])
  })
  it('ticks what is on: the sidebar, the monitoring bar, the page you are on, the theme', () => {
    const view = top(menuRows(ctx({ sidebar: false, monitorBar: true, appearance: 'dusk' })), 'View')
    expect(item(view, 'Sidebar')!.checked).toBe(false)
    expect(item(view, 'Monitoring bar')!.checked).toBe(true)
    expect(item(item(view, 'Theme')!.sub!, 'Dusk')).toMatchObject({ checked: true, radio: true })
    expect(item(item(view, 'Theme')!.sub!, 'Light')!.checked).toBe(false)
    const go = top(menuRows(ctx({ page: 'jobs' })), 'Go')
    expect(item(go, 'Jobs')).toMatchObject({ checked: true, radio: true, keys: 'Ctrl+6' })
  })
  it('Papers joins Go only while it is on in Settings', () => {
    expect(item(top(menuRows(ctx()), 'Go'), 'Papers')).toBeUndefined()
    expect(item(top(menuRows(ctx({ papers: true })), 'Go'), 'Papers')).toBeDefined()
  })
  it('with an update out, Check for updates becomes Restart to update', () => {
    const help = top(menuRows(ctx({ update: { kind: 'available', version: '0.2.8', notes: '' } })), 'Help')
    expect(item(help, 'Restart to update to 0.2.8')).toMatchObject({ strong: true })
    expect(item(top(rows, 'Help'), 'Check for updates')).toBeDefined()
  })
  it("in the browser demo on a Mac: the bar's names and ticks, with the Mac's keys", () => {
    const view = top(menuRows(ctx({ os: 'macos' })), 'View')
    expect(item(view, 'Sidebar')).toMatchObject({ checked: true, keys: '⌃⌘S' })
  })
  it('Reset and Uninstall are in red, under Troubleshooting', () => {
    const trouble = item(top(rows, 'Help'), 'Troubleshooting')!.sub!
    expect(item(trouble, 'Reset HPC Hub…')!.danger).toBe(true)
    expect(item(trouble, 'Uninstall HPC Hub…')!.danger).toBe(true)
    expect(item(trouble, 'Reload the window')!.danger).toBeUndefined()
  })
})

describe("the Mac's menu bar", () => {
  const bar = macMenu(ctx({ os: 'macos' }))
  const menu = (text: string) => (bar.find((i) => i.kind === 'submenu' && i.text === text) as
    Extract<NativeItem, { kind: 'submenu' }>).items
  const cmd = (items: NativeItem[], id: string) => items.find((i) => i.kind === 'command' && i.id === id) as
    Extract<NativeItem, { kind: 'command' }> | undefined
  it('HPC Hub, File, Edit, View, Go, Window, Help', () => {
    expect(bar.map((i) => i.kind === 'submenu' && i.text)).toEqual(['HPC Hub', 'File', 'Edit', 'View', 'Go', 'Window',
      'Help'])
    expect(bar.find((i) => i.kind === 'submenu' && i.text === 'Window')).toMatchObject({ role: 'window' })
    expect(bar.find((i) => i.kind === 'submenu' && i.text === 'Help')).toMatchObject({ role: 'help' })
  })
  it('About, Settings, Disconnect all and Quit under HPC Hub, in Title Case', () => {
    const app = menu('HPC Hub')
    expect(cmd(app, 'help.about')!.text).toBe('About HPC Hub')
    expect(cmd(app, 'app.settings')).toMatchObject({ text: 'Settings…', accel: 'CmdOrCtrl+Comma' })
    expect(cmd(app, 'app.disconnectQuit')!.text).toBe('Disconnect All and Quit')
    expect(cmd(app, 'app.quit')).toMatchObject({ text: 'Quit HPC Hub', accel: 'CmdOrCtrl+Q' })
    expect(app).toContainEqual({ kind: 'native', native: 'hide_others' })
  })
  it("the Mac's own items for editing and full screen; no terminal copy and paste", () => {
    expect(menu('Edit').filter((i) => i.kind === 'native').map((i) => i.kind === 'native' && i.native))
      .toEqual(['undo', 'redo', 'cut', 'copy', 'paste', 'select_all'])
    expect(menu('View')).toContainEqual({ kind: 'native', native: 'fullscreen' })
    expect(cmd(menu('Edit'), 'edit.termCopy')).toBeUndefined()
  })
  it('Hide or Show Sidebar by name, with ⌃⌘S; ticks on the others', () => {
    expect(cmd(menu('View'), 'view.sidebar')).toMatchObject({ text: 'Hide Sidebar', accel: 'Ctrl+CmdOrCtrl+S' })
    expect(cmd(menu('View'), 'view.sidebar')!.checked).toBeUndefined()
    const hidden = macMenu(ctx({ os: 'macos', sidebar: false }))
    const view = (hidden[3] as Extract<NativeItem, { kind: 'submenu' }>).items
    expect(cmd(view, 'view.sidebar')!.text).toBe('Show Sidebar')
    expect(cmd(view, 'view.monitorBar')!.checked).toBe(true)
    expect(cmd(menu('Go'), 'go.clusters')).toMatchObject({ checked: true, accel: 'CmdOrCtrl+1' })
  })
  it('grey items stay in the menu, off', () => {
    expect(cmd(menu('Go'), 'go.file')).toMatchObject({ enabled: false, accel: 'CmdOrCtrl+P' })
    expect(cmd(menu('Help'), 'help.docs')!.accel).toBe('Shift+CmdOrCtrl+Slash')
  })
  it('never starts or ends a menu with a line, nor doubles one', () => {
    const check = (items: NativeItem[]) => {
      expect(items[0]?.kind).not.toBe('separator')
      expect(items[items.length - 1]?.kind).not.toBe('separator')
      items.forEach((i, k) => {
        if (i.kind === 'separator') expect(items[k + 1]?.kind).not.toBe('separator')
        if (i.kind === 'submenu') check(i.items)
      })
    }
    check(bar)
  })
})

describe('keys', () => {
  it('a shortcut is matched by the key\'s place, so other layouts work', () => {
    expect(matches('mod+1', ctrl('1', 'Digit1'), 'windows')).toBe(true)
    expect(matches('mod+shift+t', ctrl('ف', 'KeyT', true), 'linux')).toBe(true)  // Persian layout
    expect(matches('mod+shift+t', ctrl('t', 'KeyT'), 'linux')).toBe(false)  // Shift must match
    expect(matches('mod+1', press_('1', { code: 'Digit1', metaKey: true }), 'macos')).toBe(true)
    expect(matches('mod+1', ctrl('1', 'Digit1'), 'macos')).toBe(false)  // Ctrl is not ⌘ on a Mac
    expect(matches('f1', press_('F1', { code: 'F1' }), 'windows')).toBe(true)
  })
  it('the Mac menu reads its accelerators', () => {
    expect(accelerator('mod+shift+t')).toBe('Shift+CmdOrCtrl+T')
    expect(accelerator('ctrl+`')).toBe('Ctrl+Backquote')
    expect(accelerator('mod+=')).toBe('CmdOrCtrl+Equal')
    expect(accelerator('alt')).toBeNull()
  })
  it('in a terminal only the commands that work there are taken; it keeps the rest', () => {
    expect(commandFor(ctrl('1', 'Digit1'), true, 'linux')?.id).toBe('go.clusters')
    expect(commandFor(ctrl('T', 'KeyT', true), true, 'linux')?.id).toBe('file.newTerminal')
    expect(commandFor(ctrl('-', 'Minus'), true, 'linux')?.id).toBe('view.zoomOut')
    expect(commandFor(ctrl('q', 'KeyQ'), true, 'linux')).toBeUndefined()  // XON for the program
    expect(commandFor(ctrl('/', 'Slash'), true, 'linux')).toBeUndefined()  // undo in a shell
    expect(commandFor(ctrl('/', 'Slash'), false, 'linux')?.id).toBe('help.shortcuts')
  })
  it("never takes a page's keys or the text keys, nor Alt combos", () => {
    expect(commandFor(ctrl('f', 'KeyF'), false, 'windows')).toBeUndefined()
    expect(commandFor(ctrl('c', 'KeyC'), false, 'windows')).toBeUndefined()
    expect(commandFor(ctrl('b', 'KeyB'), false, 'windows')).toBeUndefined()
    expect(commandFor(press_('b', { code: 'KeyB', altKey: true }), true, 'linux')).toBeUndefined()
    expect(commandFor(press_('f', { code: 'KeyF', altKey: true }), false, 'linux')).toBeUndefined()
  })
  it('the key listener asks the same list, and sends only made-up keys nowhere', () => {
    expect(keysSource).toContain('commandFor(e, terminal)')
    expect(keysSource).toContain('e.isTrusted')
  })
})

describe('a lone Alt tap', () => {
  const alt = { key: 'Alt', ctrlKey: false, shiftKey: false, metaKey: false }
  it('Alt down and up with nothing between', () => {
    const tap = altTap()
    tap.down(alt)
    expect(tap.up(alt)).toBe(true)
    expect(tap.up(alt)).toBe(false)  // once
  })
  it('Alt+B and Alt+F (a shell moving by word) are not a tap', () => {
    for (const key of ['b', 'f']) {
      const tap = altTap()
      tap.down(alt)
      tap.down({ key, ctrlKey: false, shiftKey: false, metaKey: false })
      expect(tap.up({ key })).toBe(false)
      expect(tap.up(alt)).toBe(false)
    }
  })
  it('AltGr (Ctrl+Alt), Shift+Alt, a click or leaving the window between are not either', () => {
    const tap = altTap()
    tap.down({ ...alt, ctrlKey: true })
    expect(tap.up(alt)).toBe(false)
    tap.down({ ...alt, shiftKey: true })
    expect(tap.up(alt)).toBe(false)
    tap.down(alt)
    tap.cancel()
    expect(tap.up(alt)).toBe(false)
  })
  it('holding Alt down (repeats) is still one tap when let go alone', () => {
    const tap = altTap()
    tap.down(alt)
    tap.down({ ...alt, repeat: true })
    expect(tap.up(alt)).toBe(true)
  })
  it('with the menu bar off it does nothing: the focus stays (in the terminal, the editor)', () => {
    expect(altTapDoes(false, false, false)).toBe('nothing')
    expect(altTapDoes(false, true, false)).toBe('nothing')
  })
  it('with the bar on it puts the focus on File, closes an open menu, and waits while a window is open', () => {
    expect(altTapDoes(true, false, false)).toBe('focus')
    expect(altTapDoes(true, true, false)).toBe('close')
    expect(altTapDoes(true, false, true)).toBe('nothing')
  })
  it('focusing the bar lights File, and only when the bar is on', () => {
    store.setMenuBar(false)
    expect(store.focusBar()).toBe(false)
    expect(store.menuState().nav).toBeNull()
    store.setMenuBar(true)
    expect(store.focusBar()).toBe(true)
    expect(store.menuState().nav).toEqual(onBar)
    store.setMenuBar(false)  // turned off, an open menu closes
    expect(store.menuState().nav).toBeNull()
  })
})

describe('the bar with the keys', () => {
  const rows = menuRows(ctx({ page: 'code' }))
  it('from File (an Alt tap), Left and Right move along the bar, wrapping', () => {
    let n = press(rows, onBar, 'ArrowRight').nav!
    expect(n).toMatchObject({ trail: [1], depth: 1, level: 0 })
    n = press(rows, n, 'ArrowLeft').nav!
    n = press(rows, n, 'ArrowLeft').nav!
    expect(n.trail).toEqual([4])  // Help
  })
  it('Down, Enter or Space opens the lit menu with its first item lit; Up with its last', () => {
    for (const k of ['ArrowDown', 'Enter', ' ']) {
      expect(press(rows, onBar, k).nav).toMatchObject({ depth: 2, level: 1, trail: [0, 0] })
    }
    const file = rowsAt(rows, onBar, 1)
    expect(press(rows, onBar, 'ArrowUp').nav!.trail).toEqual([0, file.length - 1])
  })
  it('F, E, V, G or H open that menu', () => {
    'fevgh'.split('').forEach((k, i) => {
      expect(press(rows, onBar, k).nav).toMatchObject({ trail: [i, 0], depth: 2, level: 1 })
    })
  })
  it('in an open menu, Left and Right go to the menu beside, still open', () => {
    let n = press(rows, onBar, 'Enter').nav!
    n = press(rows, n, 'ArrowRight').nav!
    expect(n).toMatchObject({ trail: [1, 0], depth: 2, level: 1 })  // Edit
    n = press(rows, n, 'ArrowLeft').nav!
    n = press(rows, n, 'ArrowLeft').nav!
    expect(n.trail[0]).toBe(4)  // Help
  })
  it('View > Theme opens one more level with Right; Left goes back; Enter runs and closes', () => {
    let n = press(rows, onBar, 'v').nav!
    n = press(rows, n, 't').nav!  // T lights the first T: Terminal panel, then Theme
    expect((rowsAt(rows, n, 1)[n.trail[1]] as { label: string }).label).toBe('Terminal panel')
    const theme = rowsAt(rows, n, 1).findIndex((r) => r.kind === 'item' && r.label === 'Theme')
    n = { ...n, trail: [n.trail[0], theme] }
    n = press(rows, n, 'ArrowRight').nav!
    expect(n).toMatchObject({ depth: 3, level: 2 })
    expect(press(rows, n, 'ArrowLeft').nav).toMatchObject({ depth: 2, level: 1 })
    n = press(rows, n, 'ArrowDown').nav!
    expect(press(rows, n, 'Enter')).toEqual({ nav: null, run: 'view.theme.light' })
  })
  it('Esc goes back a level, and closes from the first; Esc on the bar or Tab closes', () => {
    let n = press(rows, onBar, 'v').nav!
    const theme = rowsAt(rows, n, 1).findIndex((r) => r.kind === 'item' && r.label === 'Theme')
    n = choose(rows, n, 1, theme, true).nav!
    n = press(rows, n, 'Escape').nav!
    expect(n).toMatchObject({ depth: 2, level: 1 })
    expect(press(rows, n, 'Escape')).toEqual({ nav: null })
    expect(press(rows, onBar, 'Escape')).toEqual({ nav: null })
    expect(press(rows, n, 'Tab')).toEqual({ nav: null })
  })
})

describe('the bar with the mouse', () => {
  const rows = menuRows(ctx())
  it('a click opens a menu with nothing lit; a second click on it closes it', () => {
    const n = clickTop(rows, null, 2)!
    expect(n).toMatchObject({ trail: [2, -1], depth: 2, level: 0 })
    expect(clickTop(rows, n, 2)).toBeNull()
    expect(clickTop(rows, n, 3)).toMatchObject({ trail: [3, -1], depth: 2 })
  })
  it('while one is open, pointing at another opens that one, as in VS Code', () => {
    const n = clickTop(rows, null, 0)!
    expect(hoverTop(rows, n, 4)).toMatchObject({ trail: [4, -1], depth: 2 })
  })
  it('with none open, pointing changes nothing', () => {
    expect(hoverTop(rows, onBar, 3)).toBe(onBar)
  })
  it('pointing at an item lights it; a click on it runs it', () => {
    let n = clickTop(rows, null, 4)!  // Help
    const about = rowsAt(rows, n, 1).findIndex((r) => r.kind === 'item' && r.label === 'About HPC Hub')
    n = point(rows, n, 1, about)
    expect(choose(rows, n, 1, about, false)).toEqual({ nav: null, run: 'help.about' })
  })
  it('a grey item does nothing when picked', () => {
    const r = menuRows(ctx({ page: 'clusters' }))
    const n = clickTop(r, null, 1)!
    const find = rowsAt(r, n, 1).findIndex((x) => x.kind === 'item' && x.label === 'Find…')
    expect(choose(r, n, 1, find, false)).toEqual({ nav: n })
  })
})

describe('the menu bar is optional', () => {
  it('off by default, shown only when the setting is on (and never in the Mac app)', () => {
    store.setMenuBar(false)
    expect(store.menuBarShown()).toBe(false)
    store.setMenuBar(true)
    expect(store.menuBarShown()).toBe(store.canShowMenuBar)
    expect(store.canShowMenuBar).toBe(true)  // this test runs as Windows/Linux
    store.setMenuBar(false)
    expect(appSource).toContain('setMenuBar(!!p.menu_bar)')
    expect(keysSource).toContain('{bar && <PartBoundary name="menu bar" quiet><MenuBar')
  })
  it('the ☰ button is gone from the sidebar and the top bar', () => {
    for (const src of [appSource, sidebarSource, headerSource, keysSource]) {
      expect(src).not.toMatch(/MenuButton|hasMenuButton|☰/)
    }
  })
  it("its switch is on Settings' Advanced page, Windows and Linux only", () => {
    expect(prefsSource).toContain("menuBar: () => !canShowMenuBar ? [] : toggle('menuBar', t('app.settings.menuBar'), t('app.settings.menuBarNote')")
    expect(prefsSource).toContain('save({ menu_bar: on })')
  })
})

describe('the Keyboard shortcuts window reads the same list', () => {
  it('its rows are the commands, with the keys the menu shows', () => {
    for (const os of OSES) {
      for (const g of shortcutGroups(ctx({ os }))) {
        for (const r of g.rows) {
          const c = command(r.id)!
          expect(c, r.id).toBeDefined()
          expect(c.group).toBe(g.group)
          expect(r.keys).toEqual(keyParts(specFor(c.keys, os), os))
        }
      }
    }
  })
  it('the order list names exactly the commands that have a group', () => {
    expect([...SHORTCUT_ORDER].sort()).toEqual(COMMANDS.filter((c) => c.group).map((c) => c.id).sort())
  })
  it('every command with a group and a key on that system is in it', () => {
    for (const os of OSES) {
      const shown = new Set(shortcutGroups(ctx({ os })).flatMap((g) => g.rows.map((r) => r.id)))
      for (const c of COMMANDS) {
        const want = !!c.group && !!specFor(c.keys, os) && (!c.only || c.only.includes(os)) && c.id !== 'keys.openMenu'
        expect(shown.has(c.id), `${os} ${c.id}`).toBe(want)
      }
    }
  })
  it('the groups of the mockup, in its order; "Open the menu" (Alt) only while the menu bar is on', () => {
    expect(shortcutGroups(ctx()).map((g) => g.title)).toEqual(['General', 'Pages and view', 'Terminals',
      'Agent chats', 'Code', 'Files', 'Readers and PDFs', 'Papers (experimental)'])
    const general = (os: Os, menuBar: boolean) => shortcutGroups(ctx({ os, menuBar }))[0].rows.map((r) => r.label)
    expect(general('windows', false)).toEqual(['Settings', 'Keyboard shortcuts', 'HPC Hub help', 'Quit'])
    expect(general('windows', true)).toEqual(['Open the menu', 'Settings', 'Keyboard shortcuts', 'HPC Hub help', 'Quit'])
    expect(general('macos', true)).not.toContain('Open the menu')
  })
  it('Ctrl+/ opens it with the bar off too', () => {
    expect(commandFor({ key: '/', code: 'Slash', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false },
      false, 'windows')?.id).toBe('help.shortcuts')
  })
  it('search keeps the rows whose name, note or group matches', () => {
    const found = searchShortcuts(shortcutGroups(ctx()), 'zoom')
    expect(found.flatMap((g) => g.rows.map((r) => r.label))).toEqual(['Zoom in', 'Zoom out'])
    expect(searchShortcuts(shortcutGroups(ctx()), 'files')[0].title).toBe('Pages and view')  // in Go to a page's note
    expect(searchShortcuts(shortcutGroups(ctx()), 'nothing like it')).toEqual([])
  })
  it('the window draws shortcutGroups, not a list of its own', () => {
    expect(dialogSource).toContain('shortcutGroups(context)')
    expect(dialogSource).not.toMatch(/['"`](mod|ctrl)\+/i)  // no keys written in it
  })
})

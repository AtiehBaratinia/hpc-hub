// The app menu (2026-12-02 mockup app-menu.html): one list of commands for the ☰ menu, the Mac's menu bar, the keys
// and the Keyboard shortcuts window; grey items; a lone Alt tap; moving through the menu with the keys.
import { describe, expect, it, vi } from 'vitest'

import { en } from '../../../i18n'
import dialogSource from './ShortcutsDialog.tsx?raw'
import keysSource from '../AppKeys.tsx?raw'

vi.mock('../platform', () => ({ inTauri: false, isMac: false }))
vi.mock('../../../theme', () => ({
  THEMES: ['system', 'light', 'dark', 'charcoal', 'daylight', 'frost', 'dusk', 'sand'].map((id) => ({ id })),
}))

const { COMMANDS, GO_PAGES, MAC_MENU, SHORTCUT_ORDER, WIN_MENU, command, commandFor, macMenu, menuRows, searchShortcuts,
  shortcutGroups } = await import('./commands')
const { accelerator, keyParts, keyText, matches, specFor } = await import('./keys')
const { altTap, choose, opened, point, press, rowsAt } = await import('./nav')
type MenuContext = import('./commands').MenuContext
type Node = import('./commands').Node
type Row = import('./commands').Row
type NativeItem = import('./commands').NativeItem
type Os = import('./keys').Os

const OSES: Os[] = ['windows', 'linux', 'macos']
const ctx = (more: Partial<MenuContext> = {}): MenuContext => ({ os: 'windows', page: 'clusters', sidebar: true,
  monitorBar: true, appearance: 'system', update: { kind: 'idle' }, papers: false, ...more })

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
    const n = choose(menuRows(ctx()), opened(true), 0, 1, true).nav!  // Edit, by the keys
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

describe('the ☰ menu (Windows and Linux)', () => {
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
  it("in the browser demo on a Mac: the ☰ menu's names and ticks, with the Mac's keys", () => {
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

describe('a lone Alt tap opens the menu', () => {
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
})

describe('moving through the menu with the keys', () => {
  const rows = menuRows(ctx({ page: 'code' }))
  it('opened by the keys, File is lit; Down and Up move along the menus', () => {
    let n = opened(true)
    expect(n.trail).toEqual([0])
    n = press(rows, n, 'ArrowDown').nav!
    expect(n.trail[0]).toBe(1)
    n = press(rows, n, 'ArrowUp').nav!
    n = press(rows, n, 'ArrowUp').nav!
    expect(n.trail[0]).toBe(4)  // wraps to Help
  })
  it('Enter or Right opens a menu with its first item lit; Left or Esc go back', () => {
    let n = press(rows, opened(true), 'Enter').nav!
    expect(n).toMatchObject({ depth: 2, level: 1, trail: [0, 0] })
    n = press(rows, n, 'ArrowLeft').nav!
    expect(n).toMatchObject({ depth: 1, level: 0, trail: [0] })
    n = press(rows, n, 'ArrowRight').nav!
    expect(n.level).toBe(1)
    n = press(rows, n, 'Escape').nav!
    expect(n.level).toBe(0)
    expect(press(rows, n, 'Escape')).toEqual({ nav: null, refocus: true })
  })
  it('a letter on the first level opens that menu: F, E, V, G, H', () => {
    const labels = ['File', 'Edit', 'View', 'Go', 'Help']
    'fevgh'.split('').forEach((k, i) => {
      const n = press(rows, opened(true), k).nav!
      expect(n.trail[0], labels[i]).toBe(i)
      expect(n.level).toBe(1)
    })
  })
  it('View > Theme opens one more level; Enter on an item runs it and closes the menu', () => {
    let n = press(rows, opened(true), 'v').nav!
    n = press(rows, n, 't').nav!  // Theme? no: Terminal panel comes first; T lights the first T
    expect((rowsAt(rows, n, 1)[n.trail[1]] as { label: string }).label).toBe('Terminal panel')
    const view = rowsAt(rows, n, 1)
    const theme = view.findIndex((r) => r.kind === 'item' && r.label === 'Theme')
    n = choose(rows, n, 1, theme, true).nav!
    expect(n).toMatchObject({ depth: 3, level: 2 })
    n = press(rows, n, 'ArrowDown').nav!
    expect(press(rows, n, 'Enter')).toEqual({ nav: null, run: 'view.theme.light' })
  })
  it('Tab closes without running anything', () => {
    expect(press(rows, opened(true), 'Tab')).toEqual({ nav: null })
  })
  it('the mouse: pointing at a menu opens it with nothing lit; a click on an item runs it', () => {
    let n = point(rows, opened(false), 0, 4)  // Help
    expect(n).toMatchObject({ depth: 2, level: 0, trail: [4, -1] })
    const help = rowsAt(rows, n, 1)
    const about = help.findIndex((r) => r.kind === 'item' && r.label === 'About HPC Hub')
    n = point(rows, n, 1, about)
    expect(choose(rows, n, 1, about, false)).toEqual({ nav: null, run: 'help.about' })
  })
  it('a grey item does nothing when picked', () => {
    const r = menuRows(ctx({ page: 'clusters' }))
    const n = point(r, opened(false), 0, 1)
    const edit = rowsAt(r, n, 1)
    const find = edit.findIndex((x) => x.kind === 'item' && x.label === 'Find…')
    expect(choose(r, n, 1, find, false)).toEqual({ nav: n })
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
        const want = !!c.group && !!specFor(c.keys, os) && (!c.only || c.only.includes(os))
        expect(shown.has(c.id), `${os} ${c.id}`).toBe(want)
      }
    }
  })
  it('the groups of the mockup, in its order; "Open the menu" only where there is a ☰ button', () => {
    expect(shortcutGroups(ctx()).map((g) => g.title)).toEqual(['General', 'Pages and view', 'Terminals',
      'Agent chats', 'Code', 'Files', 'Readers and PDFs', 'Papers (experimental)'])
    const general = (os: Os) => shortcutGroups(ctx({ os }))[0].rows.map((r) => r.label)
    expect(general('windows')).toEqual(['Open the menu', 'Settings', 'Keyboard shortcuts', 'HPC Hub help', 'Quit'])
    expect(general('macos')).not.toContain('Open the menu')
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

// The app menu's commands and their keys (menu/commands.ts): the ☰ menu on Windows and Linux, the Mac's menu bar, one
// key listener for both, and the windows the commands open (Settings, Keyboard shortcuts, About, Export, Import).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import { getAppearance, onAppearance, setAppearance, type Appearance } from '../../theme'
import type { Cluster } from '../../types'
import { useActiveCluster } from '../clusters/active'
import { ComputeDialog } from '../clusters/ComputeDialog'
import { openReport } from '../report/open'
import { setMonitorBar, useEnabled } from '../terminals/monitorBarSetting'
import { useToast } from '../useToast'
import { AboutDialog, DOCS, SOURCE } from './About'
import { ExportDialog, ImportDialog } from './BackupFileDialog'
import { MenuLayer } from './menu/AppMenu'
import { command, commandFor, menuRows, type Actions, type MenuContext } from './menu/commands'
import { edit, fullScreen, restoreZoom, sendKey, zoom } from './menu/doing'
import { OS } from './menu/keys'
import { nativeKeys, useNativeMenu } from './menu/nativeMenu'
import { altTap } from './menu/nav'
import { ShortcutsDialog } from './menu/ShortcutsDialog'
import { closeMenu, focusButton, hasMenuButton, isOpen, trackFocus } from './menu/store'
import { onOpenSettings } from './openSettings'
import { openLink } from './openLink'
import type { Page } from './pages'
import { PreferencesDialog } from './Preferences'
import { useQuit } from './quit'
import type { Experiments } from './types'
import { checkUpdates, openUpdateDialog, useUpdateState } from './updates'

/** A window (dialog) is open over the page: the page's keys wait (only quit, zoom and full screen still work). */
const windowOpen = () => !!document.querySelector('[aria-modal="true"]')
const inTerminal = (el: EventTarget | null) => !!(el as Element | null)?.closest?.('.xterm')

const useAppearance = () => useSyncExternalStore(onAppearance, getAppearance)

type Open = '' | 'shortcuts' | 'about' | 'export' | 'import'

export function AppKeys({ settings, onSettings, onClose, onExperimental, page, go, sidebar, onSidebar, experiments }: {
  settings: boolean; onSettings: () => void; onClose: () => void; onExperimental: (e: Experiments) => void
  page: Page; go: (p: Page, params?: Record<string, string>) => void; sidebar: boolean; onSidebar: () => void
  experiments: Experiments
}) {
  const quit = useQuit()
  const toast = useToast()
  const [open, setOpen] = useState<Open>('')
  const [node, setNode] = useState<Cluster | null>(null)
  const { clusters, sessions, cluster } = useActiveCluster()
  const update = useUpdateState()
  const context: MenuContext = { os: OS, page, sidebar, monitorBar: useEnabled(), appearance: useAppearance(), update,
    papers: experiments.papers }

  useEffect(() => onOpenSettings(onSettings), [onSettings])
  useEffect(() => { restoreZoom(); return trackFocus() }, [])

  const actions: Actions = {
    go: (p) => go(p),
    newTerminal: () => go('terminals', { new: '1' }),
    startAgent: () => go('agents', { tab: 'running', start: '1' }),
    newProject: () => go('projects', { new: '1' }),
    computeNode: () => {
      // the cluster you are on when it is connected with no node, else the first connected one with none; when every
      // connected one has a node already, that is said
      const up = (clusters ?? []).filter((c) => sessions[c.id]?.connected)
      const free = up.filter((c) => !sessions[c.id]?.node)
      const pick = (cluster && free.includes(cluster) ? cluster : null) ?? free[0]
      const busy = cluster && up.includes(cluster) ? cluster : up[0]
      if (pick) setNode(pick)
      else if (busy) toast(t('app.menu.hasNode', { cluster: busy.name, node: sessions[busy.id]?.node ?? '' }))
      else toast(t('app.menu.connectFirst'))
    },
    exportFile: () => setOpen('export'),
    importFile: () => setOpen('import'),
    settings: onSettings,
    disconnectQuit: () => { onClose(); void quit.disconnectAndQuit() },
    quit: () => void quit.quit(),
    pageKey: (spec, terminal) => { sendKey(spec, terminal) },
    edit,
    toggleSidebar: onSidebar,
    monitorBar: (on) => {
      setMonitorBar(on)
      call('preferences.set', { monitor_bar: on }).catch((e: Error) => toast(e.message))
    },
    theme: (a: Appearance) => {
      setAppearance(a)
      call('preferences.set', { appearance: a }).catch((e: Error) => toast(e.message))
    },
    zoom,
    fullScreen: () => { void fullScreen().catch(() => {}) },
    docs: () => { void openLink(DOCS) },
    shortcuts: () => setOpen('shortcuts'),
    report: () => openReport({ kind: 'user' }),
    reload: () => location.reload(),
    reset: (kind) => { onClose(); void quit.resetAndQuit(kind) },
    update: () => {
      if (context.update.kind === 'available' || context.update.kind === 'downloading'
        || context.update.kind === 'installing') { openUpdateDialog(); return }
      void checkUpdates().then((s) => {
        if (s.kind === 'available') openUpdateDialog()
        else if (s.kind === 'none') toast(t('app.menu.newest'))
        else if (s.kind === 'error') toast(s.text, { kind: 'error' })
      })
    },
    source: () => { void openLink(SOURCE) },
    about: () => setOpen('about'),
  }
  const run = (id: string) => {
    const c = command(id)
    if (c?.run && !c.off?.(context) && !c.hidden?.(context)) c.run(actions, context)
  }
  const latest = useRef({ run, context })
  useLayoutEffect(() => { latest.current = { run, context } })

  useNativeMenu(context, run)

  // The keys: one listener for every command. Terminals keep their keys: in one, only the commands marked terminal
  // are taken before it (going to a page, a new terminal, the sidebar, zoom, full screen, help); everything else the
  // terminal gets first, and the app only what it leaves (a page's own key, like the editor's Ctrl+/, wins the same
  // way). Only a lone Alt tap opens the menu, so Alt+B and Alt+F still move by word in a shell.
  useEffect(() => {
    const tap = altTap()
    const handle = (e: KeyboardEvent, terminal: boolean) => {
      if (isOpen() || nativeKeys()) return  // the open menu takes the keys; on a Mac its menu bar answers them
      const c = commandFor(e, terminal)
      const { context: ctx, run: go } = latest.current
      if (!c || (windowOpen() && !c.always) || c.off?.(ctx)) return
      e.preventDefault()
      if (terminal) e.stopPropagation()
      go(c.id)
    }
    const before = (e: KeyboardEvent) => {
      tap.down(e)
      if (e.isTrusted && inTerminal(e.target)) handle(e, true)
    }
    const after = (e: KeyboardEvent) => { if (e.isTrusted && !e.defaultPrevented) handle(e, false) }
    const up = (e: KeyboardEvent) => {
      if (!tap.up(e) || !hasMenuButton) return
      e.preventDefault()
      if (isOpen()) closeMenu()
      else if (!windowOpen()) focusButton()
    }
    const cancel = () => tap.cancel()
    window.addEventListener('keydown', before, true)
    window.addEventListener('keydown', after)
    window.addEventListener('keyup', up, true)
    window.addEventListener('mousedown', cancel, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', before, true)
      window.removeEventListener('keydown', after)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('mousedown', cancel, true)
      window.removeEventListener('blur', cancel)
    }
  }, [])

  return (
    <>
      {hasMenuButton && <MenuLayer rows={menuRows(context)} onRun={run} />}
      {settings && <PreferencesDialog onClose={onClose} onExperimental={onExperimental}
        onDisconnectAndQuit={() => { onClose(); void quit.disconnectAndQuit() }}
        onReset={(kind) => { onClose(); void quit.resetAndQuit(kind) }} />}
      {open === 'shortcuts' && <ShortcutsDialog context={context} onClose={() => setOpen('')} />}
      {open === 'about' && <AboutDialog onClose={() => setOpen('')} />}
      {open === 'export' && <ExportDialog onClose={() => setOpen('')} />}
      {open === 'import' && <ImportDialog onClose={() => setOpen('')} />}
      {node && <ComputeDialog cluster={node} onClose={() => setNode(null)} />}
      {quit.dialog}
    </>
  )
}

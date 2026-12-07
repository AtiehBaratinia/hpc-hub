// macOS: the menu bar is the Mac's own, built by the Rust side (src-tauri/src/app_menu.rs) from what this sends, each
// time a name, a grey item or a tick changes. A click comes back as the command's name and runs here.
import { useEffect, useLayoutEffect, useRef } from 'react'

import { noted } from '../../report/recent'
import { inTauri, isMac } from '../platform'
import { macMenu, type MenuContext } from './commands'

const native = inTauri && isMac

/** True once the Mac's menu bar has HPC Hub's menu: its items answer their keys, so the page's key listener leaves
 *  them alone. Until then (and if it failed) the page answers them itself. */
let installed = false
export const nativeKeys = () => installed

export function useNativeMenu(c: MenuContext, run: (id: string) => void) {
  const spec = native ? JSON.stringify(macMenu(c)) : ''
  useEffect(() => {
    if (!spec) return
    import('@tauri-apps/api/core')
      .then(({ invoke }) => invoke('set_app_menu', { menu: JSON.parse(spec) as unknown }))
      .then(() => { installed = true })
      .catch(() => { installed = false })
  }, [spec])

  const latest = useRef(run)
  useLayoutEffect(() => { latest.current = run })
  useEffect(() => {
    if (!native) return
    let stop: (() => void) | undefined
    let gone = false
    import('@tauri-apps/api/event').then(({ listen }) => listen<string>('app-menu', (e) => latest.current(e.payload)))
      .then((un) => { if (gone) un(); else stop = un })
      .catch(noted('Could not listen to the app menu'))
    return () => { gone = true; stop?.() }
  }, [])
}

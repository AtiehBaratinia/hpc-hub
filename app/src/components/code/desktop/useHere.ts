import { useCallback, useRef } from 'react'

import { useEvent } from '../../../hooks'
import { call } from '../../../rpc'
import type { Transfer } from '../../../types/files'
import { inTauri } from '../../app/platform'
import { openFolder, openHere } from '../../files/local'
import { fileOf, savedMessage } from '../../latex/pdfDownload'
import { useToast } from '../../useToast'

/** A cluster file on this computer. Download: into Downloads/HPC Hub/<cluster> under its own name (a free one when
 *  taken), with Show in folder. Open in browser: the page and the files it uses from its folder come to
 *  Downloads/HPC Hub/<cluster>/pages, fresh each time, and open in the default browser. */
export function useHere() {
  const toast = useToast()
  const ours = useRef(new Map<string, string>())  // transfer id: where it lands
  const early = useRef(new Map<string, Transfer>())  // ended before files.download answered with its id
  const asking = useRef(0)

  const report = useCallback((t: Transfer, path: string) => {
    if (t.error) {
      toast(t.error === 'Cancelled' ? 'Download cancelled' : `Could not download ${fileOf(path)}: ${t.error}`)
      return
    }
    toast(savedMessage(path), {
      action: { label: 'Show in folder',
        run: () => { call('files.show_here', { path }).catch((e: Error) => toast(`Could not show it: ${e.message}`)) },
      } })
  }, [toast])

  useEvent<Transfer>('transfer', (t) => {
    if (!t.finished) return
    const path = ours.current.get(t.id)
    if (path !== undefined) { ours.current.delete(t.id); report(t, path) }
    else if (asking.current > 0) early.current.set(t.id, t)
  })

  const download = useCallback(async (cluster: string, path: string) => {
    asking.current++
    try {
      const got = await call<{ id: string; path: string }>('files.download',
        { cluster, remote_path: path, local_dir: await openFolder(cluster) })
      const t = early.current.get(got.id)
      if (t) report(t, got.path)
      else { ours.current.set(got.id, got.path); toast(`Downloading ${fileOf(got.path)}…`) }
    } catch (e) {
      toast(`Could not download ${fileOf(path)}: ${(e as Error).message}`)
    } finally {
      if (--asking.current === 0) early.current.clear()
    }
  }, [report, toast])

  const browse = useCallback(async (cluster: string, path: string) => {
    toast(`Opening ${fileOf(path)} in the browser…`)
    try {
      const here = await call<string>('terminals.page', { cluster, path })
      if (inTauri) await openHere(here)
      else toast(savedMessage(here))
    } catch (e) {
      toast(`Could not open ${fileOf(path)}: ${(e as Error).message ?? e}`)
    }
  }, [toast])

  return { download, browse }
}

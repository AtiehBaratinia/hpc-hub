import { useCallback, useRef } from 'react'

import { useEvent } from '../../hooks'
import { t } from '../../i18n'
import { call } from '../../rpc'
import type { Transfer } from '../../types/files'
import { openFolder } from '../files/local'
import { useToast } from '../useToast'
import { downloadState, fileOf, pdfName, savedMessage } from './pdfDownload'
import type { PdfState } from './useBuiltPdf'

/** Download the built PDF with files.download (scp, a free name, in the Files transfer list); a toast says
 *  where it went, with Show in folder. */
export function usePdfDownload(cluster: string, folder: string, main: string, pdf: PdfState, running: boolean) {
  const toast = useToast()
  const ours = useRef(new Map<string, string>())  // transfer id: where it lands
  const early = useRef(new Map<string, Transfer>())  // ended before files.download answered with its id
  const asking = useRef(0)
  const state = downloadState(pdf, running)

  const report = useCallback((tr: Transfer, path: string) => {
    if (tr.error) {
      toast(tr.error === 'Cancelled' ? t('latex.pdfDownload.cancelled')
        : t('latex.pdfDownload.failed', { error: tr.error }))
      return
    }
    toast(savedMessage(path), {
      action: { label: t('latex.pdfDownload.showInFolder'),
        run: () => {
          call('files.show_here', { path })
            .catch((e: Error) => toast(t('latex.pdfDownload.couldNotShow', { error: e.message })))
        } } })
  }, [toast])

  useEvent<Transfer>('transfer', (tr) => {
    if (!tr.finished) return
    const path = ours.current.get(tr.id)
    if (path !== undefined) { ours.current.delete(tr.id); report(tr, path) }
    else if (asking.current > 0) early.current.set(tr.id, tr)
  })

  const download = useCallback(async () => {
    if (!state.ok || !pdf.path) return
    asking.current++
    try {
      const got = await call<{ id: string; path: string }>('files.download',
        { cluster, remote_path: pdf.path, local_dir: await openFolder(cluster), name: pdfName(folder, main) })
      const tr = early.current.get(got.id)
      if (tr) report(tr, got.path)
      else { ours.current.set(got.id, got.path); toast(t('latex.pdfDownload.downloading', { name: fileOf(got.path) })) }
    } catch (e) {
      toast(t('latex.pdfDownload.failed', { error: (e as Error).message }))
    } finally {
      if (--asking.current === 0) early.current.clear()
    }
  }, [state.ok, pdf.path, cluster, folder, main, report, toast])

  return { ...state, download }
}

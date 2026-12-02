import { FileCode2 } from 'lucide-react'
import { lazy, Suspense, type ReactNode, type RefObject } from 'react'

import { t } from '../../../i18n'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { Spinner } from '../../ui/Spinner'
import type { EditorHandle } from '../Editor'
import type { MdMode } from '../../markdown/viewMode'
import type { Lang } from '../languages'
import { closeFile, openFile, setText, type OpenFile } from '../store'
import { MOD } from './mod'
import { readOnlyKeys } from './readOnly'
import { lineCount } from './text'

const Editor = lazy(() => import('../Editor'))
const PdfTab = lazy(() => import('./PdfTab'))
const MdPage = lazy(() => import('./MdPage'))

const spinner = <div className="grid h-full place-items-center"><Spinner size={24} /></div>

/** The middle of the page: the start screen, a note, or the editor for the open file. A Markdown file (md: how it
 *  shows) can show as a page too: beside the editor (Split) or in its place (Preview, the editor kept, hidden, so
 *  its undo history and cursor stay). */
export function EditorPane({ file, start, connected, following, handle, md, cursor, onGoTo, onSave, onFind,
  onSelection, onLanguage, onOpen }: {
  file: OpenFile | null; start: ReactNode | null; connected: boolean; following: boolean
  handle: RefObject<EditorHandle | null>; md: MdMode | null; cursor: number; onGoTo: () => void; onSave: () => void
  onFind: () => void; onSelection: () => void; onLanguage: (l: Lang) => void
  onOpen: (path: string, line?: number) => void
}) {
  const editor = file && (
    <Suspense fallback={spinner}>
      <Editor key={file.key} docKey={file.key} path={file.path} text={file.text} handle={handle}
        editable={file.writable && !readOnlyKeys.has(file.key)} readOnly={!file.writable}
        line={following ? lineCount(file.text) : file.cursor.line}
        onChange={() => { const h = handle.current; if (h) setText(file.key, h.text()) }}
        onSave={onSave} onFind={onFind} onSelection={onSelection} onLanguage={onLanguage} />
    </Suspense>
  )
  return (
    <div className="code-main min-h-0 flex-1">
      {start ? start : !file ? (
        <EmptyState icon={FileCode2} title={t('code.editorPane.noFile')}
          text={t('code.editorPane.pickFile', { key: `${MOD}P` })}
          action={connected ? <Button onClick={onGoTo}>{t('code.editorPane.goToFile')}</Button> : undefined} />
      ) : file.loading ? spinner : file.error ? (
        <EmptyState icon={FileCode2} title={t('code.editorPane.couldNotOpen', { name: file.name })} text={file.error}
          action={<Button onClick={() => { closeFile(file.key); void openFile(file.cluster, file.path) }}>
            {t('common.retry')}</Button>} report />
      ) : file.viewer === 'pdf' ? (
        <Suspense fallback={spinner}><PdfTab key={`${file.key}:${file.version}`} cluster={file.cluster} path={file.path} /></Suspense>
      ) : md && md !== 'edit' ? (
        <div className="flex h-full min-h-0">
          <div className={md === 'preview' ? 'hidden' : 'h-full min-w-0 flex-1 border-r border-line'}>{editor}</div>
          <Suspense fallback={spinner}>
            <MdPage file={file} split={md === 'split'} handle={handle} cursor={cursor} onOpen={onOpen} />
          </Suspense>
        </div>
      ) : md ? (
        <div className="flex h-full min-h-0"><div className="h-full min-w-0 flex-1">{editor}</div></div>
      ) : editor}
    </div>
  )
}

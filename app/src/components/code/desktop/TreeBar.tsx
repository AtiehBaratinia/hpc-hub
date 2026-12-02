import { ChevronRight, Eye, EyeOff, FilePlus, FolderPlus, RefreshCw, Upload } from 'lucide-react'
import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react'

import { t } from '../../../i18n'
import { IconButton } from '../../ui/IconButton'
import { crumbs } from './treeNav'

/** Over the tree, as in Colab's Files pane: the project switcher and Upload, New folder, Refresh and hidden files;
 *  under them where the tree is, each folder a click away. */
export function TreeBar({ head, root, home, hidden, onHidden, onUpload, onNewFile, onNewFolder, onRefresh, onRoot }: {
  head: ReactNode; root: string; home: string; hidden: boolean
  onHidden: () => void; onUpload: () => void; onNewFile: () => void; onNewFolder: () => void; onRefresh: () => void
  onRoot: (path: string) => void
}) {
  const line = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {  // a long path shows its end, the folder you are in
    if (line.current) line.current.scrollLeft = line.current.scrollWidth
  }, [root])
  const parts = crumbs(root, home)
  return (
    <div className="shrink-0">
      <div className="flex h-10 items-center gap-0.5 px-2">
        {head}
        <IconButton icon={Upload} label={t('code.treeBar.upload')} small onClick={onUpload} />
        <IconButton icon={FilePlus} label={t('code.treeBar.newFile')} small onClick={onNewFile} />
        <IconButton icon={FolderPlus} label={t('code.treeBar.newFolder')} small onClick={onNewFolder} />
        <IconButton icon={RefreshCw} label={t('common.refresh')} small onClick={onRefresh} />
        <button type="button" onClick={onHidden} aria-pressed={hidden} aria-label={t('code.treeBar.showHidden')}
          title={hidden ? t('code.treeBar.hideDot') : t('code.treeBar.showDot')}
          className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors duration-90 ${hidden
            ? 'bg-selected text-text' : 'text-dim hover:bg-hover hover:text-text'}`}>
          {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
      </div>
      <nav aria-label={t('code.treeBar.where')} ref={line}
        className="flex h-6 items-center overflow-x-auto px-3 text-xs whitespace-nowrap text-dim [scrollbar-width:none]">
        {parts.map((c, i) => (
          <Fragment key={c.path}>
            {i > 0 && <ChevronRight size={11} className="mx-0.5 shrink-0 opacity-60" />}
            {i === parts.length - 1
              ? <span title={c.path} aria-current="location" className="font-semibold text-text">{c.label}</span>
              : <button type="button" title={c.path} onClick={() => onRoot(c.path)}
                  className="rounded px-0.5 hover:bg-hover hover:text-text">{c.label}</button>}
          </Fragment>
        ))}
      </nav>
    </div>
  )
}

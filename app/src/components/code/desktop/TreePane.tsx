import { FolderSearch, PanelLeftClose } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { t } from '../../../i18n'
import type { Cluster, Session } from '../../../types/clusters'
import { ClusterPicker } from '../../clusters/ClusterPicker'
import { NotConnected } from '../../clusters/NotConnected'
import { IconButton } from '../../ui/IconButton'
import { Spinner } from '../../ui/Spinner'
import { MOD } from './mod'
import { Tree } from './Tree'
import { clampWidth, keyStep, saveWidth, savedWidth, TREE_WIDTH } from './treeWidth'

/** The left side: the cluster, the project switcher and the open folder's tree. */
export function TreePane({ cluster, active, session, root, home, current, switcher, onGoTo, onOpen, onOther, onBrowse,
  onDownload, onRoot, onHide }: {
  cluster: string; active: Cluster | null; session?: Session; root: string; home: string; current: string | null
  switcher: ReactNode; onGoTo: () => void; onOpen: (path: string) => void; onOther: (path: string) => void
  onBrowse: (path: string) => void; onDownload: (path: string) => void; onRoot: (path: string) => void
  onHide?: () => void  // the files close to a thin bar, as Terminals' sessions do (2026-12-02, the owner)
}) {
  const connected = !!session?.connected
  const [width, setWidth] = useState(() => savedWidth(window.innerWidth))
  const [dragging, setDragging] = useState(false)
  const set = (w: number) => { const c = clampWidth(w, window.innerWidth); setWidth(c); saveWidth(c) }
  const drag = (e: React.PointerEvent) => {
    e.preventDefault()
    const from = e.clientX, start = width
    setDragging(true)
    const move = (m: PointerEvent) => setWidth(clampWidth(start + m.clientX - from, window.innerWidth))
    const up = (m: PointerEvent) => {
      setDragging(false)
      set(start + m.clientX - from)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <aside aria-label={t('code.treePane.label')} style={{ width }}
      className={`relative flex shrink-0 flex-col border-r border-line bg-window ${dragging ? 'select-none' : ''}`}>
      <div role="separator" aria-orientation="vertical" aria-label={t('code.treePane.resize')} tabIndex={0}
        aria-valuenow={width} title={t('code.treePane.resize')} onPointerDown={drag}
        onDoubleClick={() => set(TREE_WIDTH)}
        onKeyDown={(e) => { const d = keyStep(e.key, e.shiftKey); if (d) { e.preventDefault(); set(width + d) } }}
        className={`absolute inset-y-0 -right-[3px] z-10 w-[6px] cursor-col-resize outline-none hover:bg-accent/40
          focus-visible:bg-accent/40 ${dragging ? 'bg-accent/40' : ''}`} />
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line px-2">
        <ClusterPicker />
        <span className="flex-1" />
        <IconButton icon={FolderSearch} label={t('code.treePane.goTo', { key: `${MOD}P` })} small disabled={!connected || !root}
          onClick={onGoTo} />
        {onHide && <IconButton icon={PanelLeftClose} label={t('code.treePane.hideFiles')} small onClick={onHide} />}
      </div>
      {!active ? <div className="grid flex-1 place-items-center"><Spinner size={20} /></div>
        : !connected ? <div className="min-h-0 flex-1 overflow-auto"><NotConnected cluster={active}
            session={session} what="files" /></div>
        : root ? <Tree cluster={cluster} root={root} home={home} head={switcher} current={current} onOpen={onOpen}
            onOther={onOther} onBrowse={onBrowse} onDownload={onDownload} onRoot={onRoot} />
        : <div className="flex h-10 shrink-0 items-center px-2">{switcher}</div>}
    </aside>
  )
}

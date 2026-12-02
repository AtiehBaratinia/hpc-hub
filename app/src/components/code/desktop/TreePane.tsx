import { FolderSearch, PanelLeftClose } from 'lucide-react'
import type { ReactNode } from 'react'

import { t } from '../../../i18n'
import type { Cluster, Session } from '../../../types/clusters'
import { ClusterPicker } from '../../clusters/ClusterPicker'
import { NotConnected } from '../../clusters/NotConnected'
import { IconButton } from '../../ui/IconButton'
import { Spinner } from '../../ui/Spinner'
import { MOD } from './mod'
import { Tree } from './Tree'

/** The left side: the cluster, the project switcher and the open folder's tree. */
export function TreePane({ cluster, active, session, root, home, current, switcher, onGoTo, onOpen, onOther, onBrowse,
  onDownload, onRoot, onHide }: {
  cluster: string; active: Cluster | null; session?: Session; root: string; home: string; current: string | null
  switcher: ReactNode; onGoTo: () => void; onOpen: (path: string) => void; onOther: (path: string) => void
  onBrowse: (path: string) => void; onDownload: (path: string) => void; onRoot: (path: string) => void
  onHide?: () => void  // the files close to a thin bar, as Terminals' sessions do (2026-12-02, the owner)
}) {
  const connected = !!session?.connected
  return (
    <aside aria-label={t('code.treePane.label')} className="flex w-[260px] shrink-0 flex-col border-r border-line bg-window">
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

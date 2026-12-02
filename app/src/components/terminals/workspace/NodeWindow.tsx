import type { Cluster } from '../../../types/clusters'
import { ComputeDialog } from '../../clusters/ComputeDialog'
import { BringBackScope } from './BringBack'
import { closeNodeWindow, useNodeWindow } from './askNode'

/** The real Get a node window with Bring back in it. also: the dead tab that opened it. */
export function NodeWindow({ cluster, also = '', onClose }: { cluster: Cluster; also?: string; onClose: () => void }) {
  return (
    <BringBackScope cluster={cluster.id} also={also}>
      <ComputeDialog cluster={cluster} onClose={onClose} />
    </BringBackScope>
  )
}

/** The window a dead tab's Continue opened (nodeWindow.ts), on the Terminals page. */
export function NodeWindowHost() {
  const w = useNodeWindow()
  return w && <NodeWindow key={w.cluster.id + w.also} cluster={w.cluster} also={w.also} onClose={closeNodeWindow} />
}

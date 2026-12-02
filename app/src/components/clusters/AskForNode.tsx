import { ConfirmDialog } from '../e/ConfirmDialog'
import { NodeWindow } from '../terminals/workspace/NodeWindow'
import { useNodeFirst } from './nodeFirst'

export function useAskForNode() {
  const n = useNodeFirst()
  const dialog = <>
    {n.words && <ConfirmDialog {...n.words} onConfirm={n.getNode} onKeep={n.runHere} onClose={n.close} />}
    {n.getting && <NodeWindow cluster={n.getting} onClose={n.closeNode} />}
  </>
  return { guard: n.guard, waiting: n.waiting, dialog }
}

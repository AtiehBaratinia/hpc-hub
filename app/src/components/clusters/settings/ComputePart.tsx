import { t } from '../../../i18n'
import type { Cluster } from '../../../types/clusters'
import { List } from '../../e/List'
import { ToggleRow } from '../../e/ToggleRow'
import { ASK } from '../ComputeDialog'
import { NodeFields } from '../node/NodeFields'

export function ComputePart({ d, up }: { d: Cluster; up: (change: Partial<Cluster>) => void }) {
  const want = d.request_node_on_connect ?? true
  const reuse = <ToggleRow label={t('clusters.settings.compute.reuse')} sub={t('clusters.settings.compute.reuseSub')}
    checked={d.reuse_running_job ?? true} onChange={(on) => up({ reuse_running_job: on })} />
  return <>
    <List>
      <ToggleRow label={t('clusters.settings.compute.onConnect')} sub={t('clusters.settings.compute.onConnectSub')}
        checked={want} onChange={(on) => up({ request_node_on_connect: on })} />
      {!want && reuse}
    </List>
    {want && <div className="pt-5">
      <NodeFields cluster={d.id} value={d.profile} onChange={(profile) => up({ profile })} />
      <ToggleRow label={ASK} sub={t('clusters.settings.compute.askSub')} checked={d.ask_node ?? false}
        onChange={(on) => up({ ask_node: on })} />
      {reuse}
    </div>}
  </>
}

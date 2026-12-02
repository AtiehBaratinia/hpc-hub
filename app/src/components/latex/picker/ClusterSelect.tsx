import { t } from '../../../i18n'
import type { LatexCluster } from '../../../types/latex'
import { Select } from '../../jobs/Select'

export function ClusterSelect({ clusters, value, onChange }:
  { clusters: LatexCluster[]; value: string; onChange: (id: string) => void }) {
  return (
    <Select label={t('latex.picker.clusterSelect.label')} value={value} onChange={onChange}
      options={clusters.map((c) => [c.id, c.connected ? c.name : t('latex.picker.clusterSelect.notConnected', { name: c.name })] as const)} />
  )
}

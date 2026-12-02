import { t } from '../../../i18n'
import type { AgentId, AgentSettings, Cluster, SettingsInfo } from '../../../types/clusters'
import { agentIcon } from '../../agents/AgentIcon'
import { SelectField } from '../../e/SelectField'
import { Field } from '../../e/Field'
import { Section } from '../../e/Section'
import { ToggleRow } from '../../e/ToggleRow'

export function AgentsPart({ d, agents, up }: {
  d: Cluster; agents: SettingsInfo['agents']; up: (change: Partial<Cluster>) => void
}) {
  const upAgent = (id: AgentId, change: Partial<AgentSettings>) => up({ [id]: { ...d[id]!, ...change } })
  return agents.map((a) => {
    const s = d[a.id]
    if (!s) return null
    return (
      <Section key={a.id} title={a.name} icon={agentIcon(a.id)}>
        <ToggleRow label={t('clusters.settings.agents.ownNode')}
          sub={s.new_node ? undefined : t('clusters.settings.agents.ownNodeOff')}
          checked={s.new_node} onChange={(new_node) => upAgent(a.id, { new_node })} />
        {a.remote_label && <ToggleRow label={a.remote_label} sub={a.remote_hint} checked={s.remote}
          onChange={(remote) => upAgent(a.id, { remote })} />}
        {a.options.map((o) => (
          <div key={o.key} className="border-b border-line px-5 pb-2">
            <SelectField label={o.label} value={String(s[o.key] ?? '')} options={o.choices}
              onChange={(x) => upAgent(a.id, { [o.key]: x })} />
          </div>
        ))}
        <div className="border-b border-line px-5 pb-2">
          <Field label={t('clusters.settings.agents.folder')} value={s.workdir === '~' ? '' : s.workdir}
            placeholder={t('clusters.settings.agents.homeFolder')}
            onChange={(e) => upAgent(a.id, { workdir: e.target.value || '~' })} />
        </div>
      </Section>
    )
  })
}

import { t } from '../../../i18n'
import type { Cluster, VsCode } from '../../../types/clusters'
import { Field } from '../../e/Field'
import { Section } from '../../e/Section'
import { Segments } from '../../e/Segments'
import { ToggleRow } from '../../e/ToggleRow'
import { NodeFields } from '../node/NodeFields'

const targets = () => [['desktop', t('clusters.settings.vscode.app')], ['browser', t('clusters.settings.vscode.browser')]] as const

export function VsCodePart({ d, up }: { d: Cluster; up: (change: Partial<Cluster>) => void }) {
  const vs = d.vscode
  if (!vs) return <p className="px-5 text-dim">{t('clusters.settings.vscode.none')}</p>
  const upVs = (change: Partial<VsCode>) => up({ vscode: { ...vs, ...change } })
  return <>
    <div className="px-5">
      <Field label={t('clusters.settings.vscode.runsFirst')} value={vs.setup} placeholder="module load VSCode"
        onChange={(e) => upVs({ setup: e.target.value })} />
      <Field label={t('clusters.settings.vscode.command')} value={vs.command}
        onChange={(e) => upVs({ command: e.target.value })} />
      <Field label={t('clusters.settings.vscode.folder')} value={vs.workdir === '~' ? '' : vs.workdir}
        placeholder={t('clusters.settings.vscode.homeFolder')} onChange={(e) => upVs({ workdir: e.target.value || '~' })} />
      <div className="py-1.5">
        <p className="mb-1.5 text-sm text-dim">{t('clusters.settings.vscode.openIn')}</p>
        <Segments label={t('clusters.settings.vscode.openIn')} value={vs.open_in} options={targets()}
          onChange={(open_in) => upVs({ open_in })} />
      </div>
    </div>
    <Section>
      <ToggleRow label={t('clusters.settings.vscode.openAuto')} sub={t('clusters.settings.vscode.openAutoSub')}
        checked={vs.open_links} onChange={(open_links) => upVs({ open_links })} />
      <ToggleRow label={t('terminals.tools.vscode.askEveryTime')} sub={t('terminals.tools.vscode.askEveryTimeNote')} checked={vs.ask ?? true} onChange={(ask) => upVs({ ask })} />
    </Section>
    <h3 className="px-5 pt-5 pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">
      {t('clusters.settings.vscode.ownNode')}</h3>
    <NodeFields cluster={d.id} value={vs.compute} onChange={(compute) => upVs({ compute })} />
  </>
}

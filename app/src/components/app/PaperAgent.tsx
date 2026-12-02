import { t } from '../../i18n'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { Select } from '../jobs/Select'
import { chooseAgent, useAgentChoice } from '../latex/history/agent/agentChoice'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'

/** The agent for a paper's Write message, Ask and Check my list; its model and effort are picked in the paper. */
export function PaperAgent() {
  const toast = useToast()
  const choice = useAgentChoice()
  return (
    <Section title={t('app.settings.papers.title')} note={t('app.settings.papers.note')}>
      <Row label={<span className="whitespace-nowrap">{t('app.settings.papers.agent')}</span>}>
        {choice ? <Select label={t('app.settings.papers.agent')} value={choice.agent}
          options={choice.agents.map((a): [string, string] => [a.id, a.name])}
          onChange={(agent) => { chooseAgent({ agent }).catch((e: Error) => toast(t('app.settings.couldNotSave', { error: e.message }))) }} />
          : <Spinner size={16} />}
      </Row>
    </Section>
  )
}

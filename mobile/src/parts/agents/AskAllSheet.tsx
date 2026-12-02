// Ask all: one prompt to every agent you pick, each writing its answer into one folder. The desktop's window.
import { useEffect, useState } from 'react'

import { agentIcon } from '@shared/components/agents/AgentIcon'
import { shortName } from '@shared/components/clusters/loginCopy'
import { useClusters } from '@shared/components/clusters/store'
import { IconToggleRow } from '@shared/components/e/IconToggleRow'
import { answersFolder, sendable } from '@shared/components/tools/format'
import { startAsk } from '@shared/components/tools/run'
import { t } from '@shared/i18n'
import { useGo } from '@shared/nav'
import { call } from '@shared/rpc'
import type { ToolSetup } from '@shared/types/tools'
import { Dialog, Field, List, MainButton, Row, Section, TextArea, ToggleRow } from '../../ui'
import { NodeFields } from '../NodeSheet'
import { FolderField } from './FolderField'

export function AskAllSheet({ setup, folder: first = '', onClose }:
  { setup: ToolSetup; folder?: string; onClose: () => void }) {
  const go = useGo()
  const { clusters } = useClusters()
  const cluster = clusters?.find((c) => c.id === setup.id)
  const claude = setup.agents.find((a) => a.id === 'claude')
  const [folder, setFolder] = useState(first || claude?.settings.workdir || '~')
  const [out, setOut] = useState('')  // empty: a new folder for this ask inside the folder (answersFolder)
  const [prompt, setPrompt] = useState('')
  const [picked, setPicked] = useState<Record<string, boolean>>(
    () => Object.fromEntries(setup.agents.map((a) => [a.id, true])))
  const [found, setFound] = useState<string[] | null>(null)
  const [checkFailed, setCheckFailed] = useState(false)
  const [discuss, setDiscuss] = useState(false)
  const [profile, setProfile] = useState(setup.profile)
  const [fits, setFits] = useState(true)
  const [remember, setRemember] = useState(true)
  const [note, setNote] = useState('')

  useEffect(() => {
    call<string[]>('tools.installed', { cluster: setup.id }).then(setFound).catch(() => setCheckFailed(true))
  }, [setup.id])

  const usable = (id: string) => !found || found.includes(id)
  const chosen = setup.agents.filter((a) => picked[a.id] && usable(a.id)).map((a) => a.id)

  const ask = () => {
    if (!prompt.trim()) { setNote(t('phone.agents.askAll.writePrompt')); return }
    if (!chosen.length) { setNote(t('phone.agents.askAll.pickAgent')); return }
    const where = folder.trim() || '~'
    onClose()
    startAsk(setup.id, { folder: where, out: out.trim() || answersFolder(where), prompt, agents: chosen, discuss,
      profile: setup.node ? null : sendable(profile), remember }, go)
  }

  return (
    <Dialog title={t('phone.agents.askAll.title', { cluster: shortName(setup) })} width={560} onClose={onClose}
      actions={<MainButton disabled={!setup.node && !fits} onClick={ask}>{t('phone.agents.askAll.button')}</MainButton>}>
      <div className="px-5">
        {note && <p className="pb-1 font-semibold text-bad">{note}</p>}
        <TextArea label={t('phone.agents.askAll.prompt')} value={prompt} rows={5}
          onChange={(e) => { setPrompt(e.target.value); setNote('') }}
          placeholder={t('phone.agents.askAll.promptPlaceholder')} />
        <FolderField cluster={setup.id} name={setup.name} value={folder} onChange={setFolder} />
        <Field label={t('phone.agents.askAll.answersGoTo')} value={out} placeholder={t('phone.agents.askAll.answersPlaceholder')}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => setOut(e.target.value)} />
      </div>
      <Section title={t('phone.agents.askAll.whoAnswers')} note={checkFailed ? t('phone.agents.askAll.checkFailed')
        : !found ? t('phone.agents.askAll.checking') : undefined}>
        {setup.agents.map((a) => (
          <IconToggleRow key={a.id} icon={agentIcon(a.id)} label={a.name} disabled={!usable(a.id)}
            checked={Boolean(picked[a.id]) && usable(a.id)}
            sub={usable(a.id) ? undefined : t('phone.agents.askAll.notInstalled')}
            onChange={(on) => { if (usable(a.id)) { setPicked({ ...picked, [a.id]: on }); setNote('') } }} />
        ))}
        <ToggleRow label={t('phone.agents.askAll.discuss')} checked={discuss} onChange={setDiscuss}
          sub={t('phone.agents.askAll.discussHint')} />
      </Section>
      {setup.node
        ? <div className="pt-5"><List><Row label={t('phone.agents.node.title')} value={setup.node} /></List></div>
        : <>
            {cluster && <section className="pt-5">
              <h3 className="px-5 pb-1 text-xs font-semibold tracking-wide text-dim uppercase">
                {t('phone.agents.node.title')}</h3>
              <p className="px-5 pb-2.5 text-sm text-dim">{t('phone.agents.node.noNodeYet')}</p>
              <NodeFields cluster={cluster} value={profile} onChange={setProfile} onValid={setFits} now />
            </section>}
            <Section><ToggleRow label={t('phone.agents.askAll.rememberSize')} checked={remember}
              onChange={setRemember} /></Section>
          </>}
    </Dialog>
  )
}

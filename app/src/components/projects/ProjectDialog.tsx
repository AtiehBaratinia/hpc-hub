import { FolderOpen } from 'lucide-react'
import { useState } from 'react'

import { t, tx } from '../../i18n'
import { call } from '../../rpc'
import { TEMPLATE_WORDS, TEMPLATES, type Place, type Project, type ProjectCluster } from '../../types/projects'
import { shortName } from '../clusters/loginCopy'
import { ChoiceRow } from '../e/ChoiceRow'
import { EDialog } from '../e/EDialog'
import { Field } from '../e/Field'
import { List } from '../e/List'
import { MainButton } from '../e/MainButton'
import { ToggleRow } from '../e/ToggleRow'
import { ReportLink } from '../report/ReportLink'
import { Spinner } from '../ui/Spinner'
import { FolderPicker } from './FolderPicker'

export type Mode = 'add' | 'new' | 'edit'

const slug = (name: string) => name.trim().replace(/[^\p{L}\p{N}_.-]+/gu, '-').replace(/^-+|-+$/g, '') || 'project'

export function ProjectDialog({ mode, project, clusters, projects, onClose, onSaved }:
  { mode: Mode; project?: Project; clusters: ProjectCluster[]; projects: Project[]; onClose: () => void;
    onSaved: (p: Project, created: boolean) => void }) {
  const create = mode === 'new'
  const first = clusters.find((c) => c.connected) ?? clusters[0]
  const [name, setName] = useState(project?.name ?? '')
  const [cluster, setCluster] = useState(project?.cluster ?? first?.id ?? '')
  const [path, setPath] = useState(project?.path ?? (create ? '~' : ''))
  const [template, setTemplate] = useState<string>(TEMPLATES[0])
  const [git, setGit] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const c = clusters.find((x) => x.id === cluster)
  const target = create ? `${(path.trim() || '~').replace(/\/+$/, '')}/${slug(name)}` : path.trim()

  const browse = () => {
    if (!c) return
    if (!c.connected) setError(t('app.projects.dialog.connectToChoose', { name: shortName(c) }))
    else { setError(''); setPicking(true) }
  }

  const picked = (p: string) => {
    setPath(p)
    if (!create && !name.trim()) setName(p.replace(/\/+$/, '').split('/').pop() ?? '')
    setError('')
  }

  const save = () => {
    if (!name.trim()) return setError(t('app.projects.dialog.giveName'))
    if (!target) return setError(t('app.projects.chooseFolder'))
    if (!c) return setError(t('app.projects.dialog.pickCluster'))
    if (create && !c.connected) return setError(t('app.projects.dialog.connectToMake', { name: shortName(c) }))
    setBusy(true)
    setError('')
    const req = create ? call<Project>('projects.create', { cluster, parent: path.trim() || '~', name, template, git })
      : mode === 'edit' ? call<Project>('projects.update', { id: project!.id, name, cluster, path: target })
        : call<Project>('projects.add', { name, cluster, path: target })
    req.then((p) => onSaved(p, create)).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }

  const mine: Place[] = projects.filter((p) => p.cluster === cluster).map((p) => ({ label: p.name, path: p.path }))
  const title = create ? t('app.projects.newProject') : mode === 'edit' ? t('app.projects.dialog.edit')
    : t('app.projects.dialog.add')
  return (
    <>
      <EDialog title={title} width={540} onClose={picking ? () => {} : onClose}
        actions={<MainButton disabled={busy} onClick={save}>{busy && <Spinner size={16} />}
          {create ? t('app.projects.dialog.create') : t('common.save')}</MainButton>}>
        <form className="px-5 pb-3" onSubmit={(e) => { e.preventDefault(); save() }}>
          <Field label={t('app.projects.dialog.name')} value={name} placeholder={t('app.projects.dialog.namePlaceholder')} autoFocus
            onChange={(e) => setName(e.target.value)} />
          <button type="submit" hidden />
        </form>
        <List>
          <ChoiceRow label={t('app.projects.dialog.cluster')} value={cluster}
            onChange={(v) => { setCluster(v); setPath(create ? '~' : ''); setError('') }}
            options={clusters.map((x) => ({ value: x.id, label: shortName(x),
              hint: x.connected ? t('app.projects.connected') : t('app.projects.notConnected') }))} />
          {create && <>
            <ChoiceRow label={t('app.projects.dialog.startWith')} value={template} onChange={setTemplate}
              options={TEMPLATES.map((x) => ({ value: x, label: t(TEMPLATE_WORDS[x]) }))} />
            <ToggleRow label={t('app.projects.dialog.git')} checked={git} onChange={setGit} />
          </>}
        </List>
        <div className="flex items-end gap-2 px-5 pt-3">
          <div className="min-w-0 flex-1">
            <Field label={create ? t('app.projects.dialog.inside') : t('app.projects.dialog.folder')} value={path}
              placeholder={create ? t('app.projects.homeFolder') : ''}
              onChange={(e) => setPath(e.target.value)} />
          </div>
          <button aria-label={t('app.projects.chooseFolder')} title={t('app.projects.chooseFolder')} onClick={browse}
            className="mb-1.5 grid size-10 shrink-0 place-items-center rounded-lg border border-line-strong
              hover:bg-hover active:bg-pressed"><FolderOpen size={18} className="text-dim" /></button>
        </div>
        {create && name.trim() && (
          <p className="px-5 pt-1 text-sm text-dim">
            {tx('app.projects.dialog.makes', { path: <span className="font-mono break-all">{target}</span> })}</p>
        )}
        {!create && c && !c.connected && !error && (
          <p className="px-5 pt-1 text-sm text-dim">
            {t('app.projects.dialog.notConnected', { name: shortName(c) })}</p>
        )}
        {error && <p className="px-5 pt-2 select-text text-bad">{error} <ReportLink className="ml-1" error={error} /></p>}
      </EDialog>
      {picking && c && (
        <FolderPicker cluster={c} start={path.trim() || '~'} projects={mine} onPick={picked}
          onClose={() => setPicking(false)} />
      )}
    </>
  )
}

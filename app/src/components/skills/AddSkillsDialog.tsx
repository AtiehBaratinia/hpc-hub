import { useCallback, useEffect, useMemo, useState } from 'react'

import { t, tn } from '../../i18n'
import { call } from '../../rpc'
import type { Skill, Target } from '../../types/skills'
import { EButton } from '../e/EButton'
import { EDialog } from '../e/EDialog'
import { Field } from '../e/Field'
import { MainButton } from '../e/MainButton'
import { SearchField } from '../e/SearchField'
import { Section } from '../e/Section'
import { ToggleRow } from '../e/ToggleRow'
import { Spinner } from '../ui/Spinner'
import { useToast } from '../useToast'

export function AddSkillsDialog({ cluster, name, targets, repo, onClose, onDone }: {
  cluster: string; name: string; targets: Target[]; repo: string; onClose: () => void; onDone: () => void
}) {
  const toast = useToast()
  const [url, setUrl] = useState(repo)
  const [found, setFound] = useState<Skill[] | null>(null)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [to, setTo] = useState<string[]>(['claude'])
  const [filter, setFilter] = useState('')
  const [adding, setAdding] = useState(false)

  const load = useCallback((address: string) => {
    setLoading(true)
    setNote('')
    setFound(null)
    setPicked([])
    call<Skill[]>('skills.browse', { cluster, url: address.trim() })
      .then((got) => { setFound(got); if (!got.length) setNote(t('terminals.skills.add.noneThere')) })
      .catch((e: Error) => setNote(t('terminals.skills.add.couldNotLoad', { error: e.message })))
      .finally(() => setLoading(false))
  }, [cluster])
  useEffect(() => load(repo), [load, repo])

  const shown = useMemo(() => {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean)
    return (found ?? []).filter((k) => words.every((w) => `${k.name} ${k.description} ${k.path}`.toLowerCase()
      .includes(w)))
  }, [found, filter])
  const tick = (path: string, on: boolean) => setPicked((p) => on ? [...p, path] : p.filter((x) => x !== path))
  const turn = (id: string, on: boolean) => setTo((ids) => on ? [...ids, id] : ids.filter((x) => x !== id))

  const add = () => {
    setAdding(true)
    call('skills.install', { cluster, paths: picked, targets: to })
      .then(() => { toast(tn('terminals.skills.add.added', picked.length)); onDone(); onClose() })
      .catch((e: Error) => { toast(t('terminals.skills.add.couldNotAdd', { error: e.message })); setAdding(false) })
  }

  return (
    <EDialog title={t('terminals.skills.add.title', { name })} width={600} onClose={onClose}
      actions={<MainButton disabled={adding || !picked.length || !to.length} onClick={add}>
        {adding && <Spinner size={16} />}{picked.length ? tn('terminals.skills.add.addN', picked.length) : t('terminals.skills.add.addSkills')}
      </MainButton>}>
      <form className="flex items-end gap-2 px-5" onSubmit={(e) => { e.preventDefault(); if (url.trim()) load(url) }}>
        <div className="min-w-0 flex-1"><Field label={t('terminals.skills.add.repository')} value={url} onChange={(e) => setUrl(e.target.value)} /></div>
        <EButton type="submit" className="mb-1.5" disabled={loading || !url.trim()}>{t('terminals.skills.add.look')}</EButton>
      </form>
      {note && <p className="px-5 pt-2 text-dim">{note}</p>}
      {loading && <div className="grid h-24 place-items-center"><Spinner size={20} /></div>}
      {found && found.length > 0 && <>
        <Section title={t('terminals.skills.add.found', { n: found.length })}>
          {found.length > 8 && <div className="border-b border-line px-5 py-2">
            <SearchField value={filter} onChange={setFilter} placeholder={t('terminals.skills.add.filter')} /></div>}
          {shown.map((k) => (
            <div key={k.path} title={k.path}>
              <ToggleRow label={k.name} sub={k.description} checked={picked.includes(k.path)}
                onChange={(on) => tick(k.path, on)} />
            </div>
          ))}
        </Section>
        <Section title={t('terminals.skills.add.addThemTo')}>
          {targets.map((x) => <ToggleRow key={x.id} label={x.label} sub={x.folder} checked={to.includes(x.id)}
            onChange={(on) => turn(x.id, on)} />)}
        </Section>
      </>}
    </EDialog>
  )
}

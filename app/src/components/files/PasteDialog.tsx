import { useEffect, useState } from 'react'

import { t, type TextKey } from '../../i18n'
import { call } from '../../rpc'
import type { Clip, CopyPlan } from '../../types/files'
import { EDialog } from '../e/EDialog'
import { MainButton } from '../e/MainButton'
import { Section } from '../e/Section'
import { Segments } from '../e/Segments'
import { Spinner } from '../ui/Spinner'
import { size } from './format'

const BIG = 5 * 1000 ** 3  // past this, Globus (cluster to cluster) beats streaming through the laptop

export type How = 'laptop' | 'globus'
const HOW_NOTE: Record<How, TextKey> = { laptop: 'code.files.paste.laptopNote', globus: 'code.files.paste.globusNote' }

export function PasteDialog({ clip, dstName, dstDir, onGo, onClose }:
  { clip: Clip; dstName: string; dstDir: string; onGo: (skip: string[], how: How, total: number) => void;
    onClose: () => void }) {
  const [plan, setPlan] = useState<CopyPlan | null>(null)
  const [error, setError] = useState('')
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [how, setHow] = useState<How>('laptop')

  useEffect(() => {
    if (!clip.folder) return
    call<CopyPlan>('files.copy_plan', { cluster: clip.cluster, path: clip.path })
      .then((p) => {
        setPlan(p)
        if (p.sizes.reduce((n, s) => n + s.size, 0) > BIG) setHow('globus')  // big: cluster to cluster
      })
      .catch((e: Error) => setError(e.message))
  }, [clip])

  const total = plan ? plan.sizes.filter((s) => !left.has(s.name)).reduce((n, s) => n + s.size, 0) : 0
  const flip = (name: string) => setLeft((l) => {
    const next = new Set(l)
    if (!next.delete(name)) next.add(name)
    return next
  })
  const ready = !clip.folder || plan !== null || error !== ''

  return (
    <EDialog title={t('code.files.paste.title', { name: clip.name, cluster: dstName })} onClose={onClose} width={540}
      actions={<MainButton disabled={!ready} onClick={() => { onClose(); onGo([...left], how, total) }}>
        {t('common.copy')}</MainButton>}>
      <div className="px-5 text-sm text-dim">
        <p className="truncate" title={clip.path}>{t('code.files.paste.from', { cluster: clip.clusterName, path: clip.path })}</p>
        <p className="truncate" title={dstDir}>{t('code.files.paste.into', { cluster: dstName, path: dstDir })}</p>
      </div>

      {clip.folder && (
        <Section title={t('code.files.paste.what')} note={<>
          {error ? t('code.files.paste.couldNotMeasure', { error }) : !plan ? t('code.files.paste.measuring')
            : t('code.files.paste.willCopy', { size: size(total) })}
          {total > BIG && how === 'laptop' && <> {t('code.files.paste.big')}</>}
        </>}>
          <div className="max-h-[280px] overflow-auto">
            {!plan && !error && <div className="grid h-12 place-items-center border-b border-line"><Spinner /></div>}
            {plan && !plan.sizes.length && <p className="border-b border-line px-5 py-3 text-dim">
              {t('code.files.paste.empty')}</p>}
            {plan?.sizes.map((s) => (
              <label key={s.name} className="flex min-h-11 items-center gap-3 border-b border-line px-5 hover:bg-hover">
                <input type="checkbox" checked={!left.has(s.name)} onChange={() => flip(s.name)}
                  className="size-[18px] accent-[var(--color-accent)]" />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="text-sm tabular-nums text-dim">{size(s.size)}</span>
              </label>
            ))}
          </div>
        </Section>
      )}

      <section className="px-5 pt-5">
        <h3 className="pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">{t('code.files.paste.how')}</h3>
        <Segments label={t('code.files.paste.how')} value={how} onChange={setHow}
          options={[['laptop', t('code.files.paste.laptop')], ['globus', 'Globus']] as const} />
        <p className="pt-2 text-sm text-dim">{t(HOW_NOTE[how])}</p>
      </section>
    </EDialog>
  )
}

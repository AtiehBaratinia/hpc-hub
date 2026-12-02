// Before a copy to another cluster: what is inside and how big, so big parts can stay behind, and how it goes:
// Globus, cluster to cluster, or through this phone (the phone's data, and HPC Hub open until done).
import { Check, Globe, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'

import { size } from '@shared/components/files/format'
import { Spinner } from '@shared/components/ui/Spinner'
import { t } from '@shared/i18n'
import { call } from '@shared/rpc'
import type { Clip, CopyPlan } from '@shared/types/files'
import { Dialog, MainButton, Row, Section } from '../../ui'
import { shortCluster, wrapPath } from '../code/util'

const BIG = 5 * 1000 ** 3  // past this, Globus beats sending everything through the phone

export type How = 'laptop' | 'globus'  // the backend calls "through this device" laptop

export function PasteSheet({ clip, dstName, dstDir, onGo, onClose }: {
  clip: Clip; dstName: string; dstDir: string; onGo: (skip: string[], how: How, total: number) => void
  onClose: () => void
}) {
  const [plan, setPlan] = useState<CopyPlan | null>(null)
  const [error, setError] = useState('')
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [how, setHow] = useState<How>('laptop')

  useEffect(() => {
    if (!clip.folder) return
    call<CopyPlan>('files.copy_plan', { cluster: clip.cluster, path: clip.path })
      .then((p) => {
        setPlan(p)
        if (p.sizes.reduce((n, s) => n + s.size, 0) > BIG) setHow('globus')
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
  const go = () => { onClose(); onGo([...left], how, total) }

  const where = (cluster: string, path: string) => wrapPath(`${shortCluster(cluster)}: ${path}`)
  return (
    <Dialog title={t('phone.files.paste.title', { name: clip.name })} onClose={onClose}
      actions={<MainButton disabled={!ready} onClick={go}>
        {total ? t('phone.files.paste.copySize', { size: size(total) }) : t('common.copy')}</MainButton>}>
      <div className="border-t border-line">
        <Row label={t('phone.files.paste.from')} value={where(clip.clusterName, clip.path)} />
        <Row label={t('phone.files.paste.into')} value={where(dstName, dstDir)} />
      </div>

      {clip.folder && (
        <Section title={t('phone.files.paste.what')}>
          <div className="max-h-[280px] overflow-y-auto">
            {!plan && !error && <div className="grid h-14 place-items-center"><Spinner /></div>}
            {error && <p className="px-5 py-3 text-bad">{t('phone.files.paste.couldNotMeasure', { error })}</p>}
            {plan && !plan.sizes.length && <p className="px-5 py-3 text-dim">{t('phone.files.paste.empty')}</p>}
            {plan?.sizes.map((s) => (
              <label key={s.name} className="flex min-h-14 items-center gap-3 border-b border-line px-5 active:bg-pressed">
                <input type="checkbox" checked={!left.has(s.name)} onChange={() => flip(s.name)}
                  className="size-5 shrink-0 accent-[var(--color-accent)]" />
                <span className="min-w-0 flex-1 break-all">{s.name}</span>
                <span className="font-medium tabular-nums">{size(s.size)}</span>
              </label>
            ))}
          </div>
          {plan && plan.sizes.length > 0 && <p className="px-5 py-2 text-sm text-dim">{t('phone.files.paste.untick')}</p>}
        </Section>
      )}

      <Section title={t('phone.files.paste.how')}>
          {([['globus', Globe, t('phone.files.paste.globus'), t('phone.files.paste.globusSub')],
            ['laptop', Smartphone, t('phone.files.paste.phone'), t('phone.files.paste.phoneSub')]] as const)
            .map(([k, Icon, label, sub]) => (
            <Row key={k} icon={Icon} label={label} sub={sub} onPress={() => setHow(k)}>
              {how === k && <Check size={20} aria-label={t('phone.files.paste.chosen')} className="shrink-0" />}
            </Row>
          ))}
        {how === 'laptop' && total > BIG && (
          <p className="px-5 py-2 text-sm text-dim">{t('phone.files.paste.tooMuch', { size: size(total) })}</p>
        )}
      </Section>
    </Dialog>
  )
}

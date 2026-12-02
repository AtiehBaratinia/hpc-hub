import { FolderOpen } from 'lucide-react'

import { t, tx } from '../../i18n'
import type { CopyTarget, CopyTargets, Place } from '../../types/projects'
import { shortName } from '../clusters/loginCopy'
import { ChoiceRow } from '../e/ChoiceRow'
import { Field } from '../e/Field'
import { List } from '../e/List'
import { Segments } from '../e/Segments'
import { placeKind, placeLabel } from '../files/placeWords'
import { Spinner } from '../ui/Spinner'
import { inside } from './copyInto'

type Props = {
  info: CopyTargets
  to: string
  onTo: (id: string) => void
  dst: CopyTarget | undefined
  spots: Place[]
  spot: Place | undefined
  into: string | null
  intoPath: string
  onInto: (path: string) => void
  onBrowse: () => void
}

/** The cluster, the storage place and the folder the copy lands in. */
export function CopyWhere({ info, to, onTo, dst, spots, spot, into, intoPath, onInto, onBrowse }: Props) {
  const dstName = dst ? shortName(dst) : ''
  return (
    <>
      <List>
        <ChoiceRow label={t('app.projects.copy.to')} value={to} onChange={onTo} options={info.targets.map((x) => ({
          value: x.id, label: x.same ? t('app.projects.copy.anotherFolder', { name: shortName(x) }) : shortName(x),
          hint: x.same ? t('app.projects.copy.likeGroup')
            : x.connected ? t('app.projects.connected') : t('app.projects.notConnected') }))} />
      </List>
      <div className="px-5 pt-3">
        {dst && !dst.connected
          ? <p className="text-sm text-dim">{t('app.projects.copy.connectToChoose', { name: dstName })}</p>
          : spots.length > 0 ? <Segments label={t('app.projects.copy.into')} value={spot?.path ?? ''}
              options={spots.map((s) => [s.path, placeLabel(s)] as const)}
              onChange={(path) => {
                const s = spots.find((x) => x.path === path)
                if (s && !inside(intoPath, s.path)) onInto(s.path)
              }} />
            : <Spinner />}
        {spot && placeKind(spot) === 'scratch' && (
          <p className="pt-2 text-sm text-dim">{t('app.projects.copy.scratch')}</p>
        )}
        <div className="flex items-end gap-2 pt-1">
          <div className="min-w-0 flex-1"><Field label={t('app.projects.copy.intoFolder')} value={into ?? intoPath}
            onChange={(e) => onInto(e.target.value)} /></div>
          <button aria-label={t('app.projects.chooseFolder')} title={t('app.projects.chooseFolder')} onClick={onBrowse}
            className="mb-1.5 grid size-10 shrink-0 place-items-center rounded-lg border border-line-strong
              hover:bg-hover active:bg-pressed"><FolderOpen size={18} className="text-dim" /></button>
        </div>
        <p className="text-sm text-dim">{tx('app.projects.copy.lands', { path: <span className="font-mono break-all">
          {intoPath.replace(/\/+$/, '')}/{info.name}</span> })}</p>
      </div>
    </>
  )
}

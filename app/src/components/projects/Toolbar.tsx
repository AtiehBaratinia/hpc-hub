import { FolderOpen, Laptop, Plus } from 'lucide-react'

import { t } from '../../i18n'
import type { ProjectCluster } from '../../types/projects'
import { shortName } from '../clusters/loginCopy'
import { EButton } from '../e/EButton'
import { SearchField } from '../e/SearchField'
import { Segments } from '../e/Segments'
import { Select } from '../jobs/Select'
import { ALL, YOURS } from './filter'

export function Toolbar({ places, at, onWhere, groups, inGroup, onGroup, query, onQuery, onAdd, onCreate, onFromLaptop }: {
  places: ProjectCluster[]; at: string; onWhere: (id: string) => void
  groups: string[]; inGroup: string; onGroup: (g: string) => void
  query: string; onQuery: (q: string) => void; onAdd: () => void; onCreate: () => void
  onFromLaptop: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 pb-4">
      {places.length > 1 && <Segments fit label={t('app.projects.toolbar.cluster')} value={at} onChange={onWhere}
        options={[[ALL, t('app.projects.toolbar.all')], ...places.map((c) => [c.id, shortName(c)] as const)]} />}
      {groups.length > 1 && <div className="ml-auto"><Select label={t('app.projects.toolbar.group')} value={inGroup} onChange={onGroup}
        options={[[ALL, t('app.projects.toolbar.groupAll')],
          ...groups.map((g) => [g, g === YOURS ? t('app.projects.yours') : g] as const)]} /></div>}
      <div className={`${groups.length > 1 ? '' : 'ml-auto '}w-[240px] min-w-[140px] shrink`}>
        <SearchField value={query} onChange={onQuery} placeholder={t('app.projects.toolbar.search')} />
      </div>
      <EButton icon={FolderOpen} onClick={onAdd} title={t('app.projects.toolbar.addTip')}
        aria-label={t('app.projects.toolbar.add')} className="@max-[860px]:px-3">
        <span className="@max-[860px]:hidden">{t('app.projects.toolbar.add')}</span></EButton>
      <EButton icon={Laptop} onClick={onFromLaptop} title={t('app.projects.toolbar.fromLaptopTip')}
        aria-label={t('app.projects.fromLaptop')} className="@max-[860px]:px-3">
        <span className="@max-[860px]:hidden">{t('app.projects.fromLaptop')}</span></EButton>
      <EButton kind="primary" icon={Plus} onClick={onCreate}>{t('app.projects.newProject')}</EButton>
    </div>
  )
}

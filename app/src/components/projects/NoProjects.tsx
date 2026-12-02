import { Folder, FolderOpen, Laptop, Plus } from 'lucide-react'

import { t } from '../../i18n'
import { EButton } from '../e/EButton'
import { EmptyState } from '../e/EmptyState'

export function NoProjects({ onAdd, onCreate, onFromLaptop }:
  { onAdd: () => void; onCreate: () => void; onFromLaptop?: () => void }) {
  return (
    <div className="grid h-full place-items-center">
      <EmptyState icon={Folder} title={t('app.projects.none.title')}
        text={t(onFromLaptop ? 'app.projects.none.textLaptop' : 'app.projects.none.text')}
        action={<>
          <EButton icon={FolderOpen} onClick={onAdd}>{t('app.projects.none.add')}</EButton>
          {onFromLaptop && <EButton icon={Laptop} onClick={onFromLaptop}>{t('app.projects.fromLaptop')}</EButton>}
          <EButton kind="primary" icon={Plus} onClick={onCreate}>{t('app.projects.newProject')}</EButton>
        </>} />
    </div>
  )
}

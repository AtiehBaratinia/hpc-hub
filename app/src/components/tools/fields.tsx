import { FolderOpen } from 'lucide-react'
import { useState } from 'react'

import { t } from '../../i18n'
import type { Place } from '../../types/projects'
import { Field } from '../e/Field'
import { FolderPicker } from '../projects/FolderPicker'

export function FolderField({ cluster, label = t('terminals.tools.folder.label'), value, onChange, projects }: {
  cluster: { id: string; name: string }; label?: string; value: string; onChange: (v: string) => void
  projects?: Place[]
}) {
  const [picking, setPicking] = useState(false)
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Field label={label} value={value === '~' ? '' : value} placeholder={t('terminals.tools.folder.home')}
          onChange={(e) => onChange(e.target.value || '~')} />
      </div>
      <button aria-label={t('terminals.tools.folder.choose')} title={t('terminals.tools.folder.choose')} onClick={() => setPicking(true)}
        className="mb-1.5 grid size-10 shrink-0 place-items-center rounded-lg border border-line-strong
          hover:bg-hover active:bg-pressed"><FolderOpen size={18} className="text-dim" /></button>
      {picking && <FolderPicker cluster={{ ...cluster, connected: true }} start={value.trim() || '~'}
        projects={projects} onPick={onChange} onClose={() => setPicking(false)} />}
    </div>
  )
}

import { useState } from 'react'

import { t } from '../../i18n'
import type { CatalogSkill, Target } from '../../types/skills'
import { EDialog } from '../e/EDialog'
import { MainButton } from '../e/MainButton'
import { Section } from '../e/Section'
import { ToggleRow } from '../e/ToggleRow'

export function AddToDialog({ skill, targets, onClose, onAdd }:
  { skill: CatalogSkill; targets: Target[]; onClose: () => void; onAdd: (targets: string[]) => void }) {
  const [picked, setPicked] = useState(() => targets.map((x) => x.id).filter((id) => !skill.on.includes(id)))
  return (
    <EDialog title={t('terminals.skills.addTo.title', { name: skill.name })} width={460} onClose={onClose}
      actions={<MainButton disabled={!picked.length} onClick={() => { onClose(); onAdd(picked) }}>{t('terminals.skills.add.add')}</MainButton>}>
      <p className="px-5 text-dim">{skill.description}</p>
      <Section title={t('terminals.skills.addTo.addItTo')}>
        {targets.map((x) => (
          <ToggleRow key={x.id} label={x.label} sub={skill.on.includes(x.id) ? t('terminals.skills.addTo.hasIt') : x.folder}
            checked={picked.includes(x.id)}
            onChange={(on) => setPicked(on ? [...picked, x.id] : picked.filter((id) => id !== x.id))} />
        ))}
      </Section>
    </EDialog>
  )
}

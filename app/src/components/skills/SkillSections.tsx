import { Plus, Sparkles, Trash2 } from 'lucide-react'

import { t } from '../../i18n'
import type { CatalogSkill, Skill, SkillList } from '../../types/skills'
import { EButton } from '../e/EButton'
import { IconBtn } from '../e/IconBtn'
import { ItemRow } from '../e/ItemRow'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { Spinner } from '../ui/Spinner'

export function SkillSections({ list, adding, label, onAdd, onRemove }: {
  list: SkillList; adding: string; label: (target: string) => string
  onAdd: (k: CatalogSkill) => void; onRemove: (k: Skill) => void
}) {
  return (
    <>
      <Section title={t('terminals.skills.list.ours')}>
        {list.catalog.map((k) => (
          <ItemRow key={k.folder} icon={Sparkles} label={<span className="font-medium">{k.name}</span>}
            sub={<>{k.on.length > 0 && <span className="text-text">{t('terminals.skills.list.in', { targets: k.on.map(label).join(', ') })} · </span>}
              {k.description}</>}
            trailing={adding === k.folder ? <span className="grid size-9 place-items-center"><Spinner /></span>
              : <EButton small icon={Plus} onClick={() => onAdd(k)}>{t('terminals.skills.add.add')}</EButton>} />
        ))}
      </Section>
      {list.targets.map((x) => {
        const mine = list.installed.filter((k) => k.target === x.id && !k.managed)
        const builtIn = list.installed.filter((k) => k.target === x.id && k.managed)
        return (
          <Section key={x.id} title={x.label}
            note={builtIn.length > 0 && t('terminals.skills.list.comesWith', { target: x.label, names: builtIn.map((k) => k.name).join(', ') })}>
            {mine.map((k) => (
              <ItemRow key={k.path} title={k.path} label={k.name} sub={k.description || k.path}
                trailing={<IconBtn icon={Trash2} label={t('terminals.skills.list.remove', { name: k.name })} onClick={() => onRemove(k)} />} />
            ))}
            {!mine.length && <Row label={<span className="text-dim">{t('terminals.skills.list.none')}</span>} />}
          </Section>
        )
      })}
    </>
  )
}

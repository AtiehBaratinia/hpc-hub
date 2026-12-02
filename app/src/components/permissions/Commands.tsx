import { useState } from 'react'

import { t } from '../../i18n'
import type { CommandGroup } from '../../types/permissions'
import { Row } from '../e/Row'
import { Section } from '../e/Section'
import { CommandsDialog } from './CommandsDialog'
import { GROUPS } from './groups'

const OWN = 'own'  // the id of the group of commands you added

const count = (on: number, all: number) =>
  all ? t('clusters.permissions.commands.count', { on, all }) : t('clusters.permissions.commands.none')

export function Commands({ groups, custom, allowed, onChange, onAdd }: {
  groups: CommandGroup[]; custom: string[]; allowed: Set<string>; onChange: (cmds: string[], on: boolean) => void
  onAdd: (cmd: string) => void
}) {
  const [open, setOpen] = useState<CommandGroup | null>(null)
  const own = t('clusters.permissions.commands.own')
  const known = (c: string) => groups.some((g) => g.commands.includes(c)) || custom.includes(c)
  return (
    <Section title={t('clusters.permissions.commands.title')} note={t('clusters.permissions.commands.note')}>
      {groups.map((g) => (
        <Row key={g.id ?? g.title} label={GROUPS[g.title] ?? g.title} opens onPress={() => setOpen(g)}
          sub={count(g.commands.filter((c) => allowed.has(c)).length, g.commands.length)} />
      ))}
      <Row label={own} opens onPress={() => setOpen({ id: OWN, title: own, note: '', commands: custom })}
        sub={count(custom.filter((c) => allowed.has(c)).length, custom.length)} />
      {open && <CommandsDialog group={open} own={open.id === OWN} allowed={allowed} known={known}
        commands={open.id === OWN ? custom : open.commands} onChange={onChange} onAdd={onAdd}
        onClose={() => setOpen(null)} />}
    </Section>
  )
}

import { t } from '../../i18n'
import type { Place, PlaceKind } from '../../types/files'
import type { StorageRow } from '../../types/usage'

/** home, project or scratch: what the backend says (files/remote_fs.py Place.kind), else, from an older backend,
 * read off its English label ("Home", "Project", "Project (mygroup)"). */
export function placeKind(p: Pick<Place, 'label' | 'kind'>): PlaceKind {
  if (p.kind !== undefined) return p.kind
  return p.label === 'Home' ? 'home' : /^Project( \(|$)/.test(p.label) ? 'project'
    : /^Scratch( \(|$)/.test(p.label) ? 'scratch' : ''
}

/** "Project (mygroup)" from an older backend: the group in brackets. */
const groupOf = (p: Pick<Place, 'label' | 'group'>) => p.group ?? /\((.+)\)$/.exec(p.label)?.[1] ?? ''

/** A place's name as shown: Home, Project, Scratch (with the group when there are several) in the app's
 * language; another place's name as the cluster has it. */
export function placeLabel(p: Pick<Place, 'label' | 'kind' | 'group'>): string {
  const kind = placeKind(p)
  if (kind === 'home') return t('app.places.home')
  if (kind !== 'project' && kind !== 'scratch') return p.label
  const group = groupOf(p)
  return group ? t(kind === 'project' ? 'app.places.projectOf' : 'app.places.scratchOf', { group })
    : t(kind === 'project' ? 'app.places.project' : 'app.places.scratch')
}

/** A storage row's kind (compute/usage/storage.py Storage.kind), or from its label with an older backend. */
export function rowKind(r: Pick<StorageRow, 'label' | 'kind'>): PlaceKind {
  if (r.kind !== undefined) return r.kind
  return r.label === 'Home' ? 'home' : /scratch/i.test(r.label) ? 'scratch' : /project/i.test(r.label) ? 'project' : ''
}

/** A storage row's name as shown: Home in the app's language, the quota tool's name for the others. */
export const rowLabel = (r: Pick<StorageRow, 'label' | 'kind'>) => (rowKind(r) === 'home' ? t('app.places.home') : r.label)

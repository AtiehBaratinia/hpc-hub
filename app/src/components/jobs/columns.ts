import type { TextKey } from '../../i18n'
import type { SortKey } from './format'

/** title: the key of its heading's text. hide: the container width under which the column goes. */
export type Column = { key: SortKey; title: TextKey; right?: boolean; hide?: string; grow?: boolean }
export type Sort = { key: SortKey; desc: boolean }

export const NUMBERS = new Set<SortKey>(['id', 'time', 'res', 'su'])  // tabular figures here only: they widen hyphens

export const COLUMNS: Column[] = [
  { key: 'id', title: 'clusters.jobs.columns.id' },
  { key: 'name', title: 'clusters.jobs.columns.name', grow: true },
  { key: 'user', title: 'clusters.jobs.columns.user', hide: '@max-[760px]:hidden' },
  { key: 'state', title: 'clusters.jobs.columns.state' },
  { key: 'time', title: 'clusters.jobs.columns.time' },
  { key: 'res', title: 'clusters.jobs.columns.res', right: true, hide: '@max-[940px]:hidden' },
  { key: 'su', title: 'clusters.jobs.columns.su', right: true, hide: '@max-[1000px]:hidden' },
  { key: 'where', title: 'clusters.jobs.columns.where', hide: '@max-[640px]:hidden' },
]

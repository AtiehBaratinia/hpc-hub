import type { TextKey } from '../../i18n'
import type { SortKey } from './format'

export type Column = { key: SortKey | 'group' | 'running' | 'git'; title: TextKey; hide?: string }
// title: the key of its heading; hide: the container width under which the column goes
export const COLUMNS: Column[] = [
  { key: 'name', title: 'app.projects.columns.name' },
  { key: 'cluster', title: 'app.projects.columns.cluster', hide: '@max-[540px]:hidden' },
  { key: 'group', title: 'app.projects.columns.group', hide: '@max-[760px]:hidden' },
  { key: 'opened', title: 'app.projects.columns.opened', hide: '@max-[620px]:hidden' },
  { key: 'running', title: 'app.projects.columns.running', hide: '@max-[860px]:hidden' },
  { key: 'git', title: 'app.projects.columns.git', hide: '@max-[1000px]:hidden' },
]

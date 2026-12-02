import {
  Bot, FileCode2, FileText, FolderOpen, Gauge, LayoutGrid, ListChecks, Server, SquareTerminal, type LucideIcon,
} from 'lucide-react'

import type { TextKey } from '../../i18n'
import type { Experiments } from './types'

/** The pages in the sidebar. The rest are older names that now open a tab of one of them (App.tsx MOVED). */
export type Page = 'clusters' | 'projects' | 'terminals' | 'code' | 'agents' | 'backup' | 'latex' | 'jobs' | 'usage' |
  'files' |
  'permissions' | 'skills' | 'schedules' | 'globus'

/** title: the key of its name (looked up when drawn). experiment: shown only while that experimental part is on in
 *  Settings. */
export type Item = { page: Page; title: TextKey; icon: LucideIcon; experiment?: keyof Experiments }

export const HOME: Item = { page: 'clusters', title: 'app.sidebar.pages.clusters', icon: Server }

export const GROUPS: [TextKey, Item[]][] = [
  ['app.sidebar.groups.work', [
    { page: 'projects', title: 'app.sidebar.pages.projects', icon: LayoutGrid },
    { page: 'terminals', title: 'app.sidebar.pages.terminals', icon: SquareTerminal },
    { page: 'code', title: 'app.sidebar.pages.code', icon: FileCode2 },
    { page: 'agents', title: 'app.sidebar.pages.agents', icon: Bot },
    { page: 'latex', title: 'app.sidebar.pages.papers', icon: FileText, experiment: 'papers' },
  ]],
  ['app.sidebar.groups.cluster', [
    { page: 'jobs', title: 'app.sidebar.pages.jobs', icon: ListChecks },
    { page: 'usage', title: 'app.sidebar.pages.usage', icon: Gauge },
  ]],
  ['app.sidebar.groups.data', [
    { page: 'files', title: 'app.sidebar.pages.files', icon: FolderOpen },
  ]],
]

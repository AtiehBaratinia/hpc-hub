import type { TextKey } from '../i18n'
import type { Place } from './files'

export type Project = {
  id: string  // cluster:path
  name: string
  cluster: string
  cluster_name: string  // empty: a cluster you no longer have
  path: string
  group: string  // the shared folder's group (/scratch/<group>/you); '' in your own space
  main_tex: string
  kind: string
  latex: boolean
  opened: number
  copy_to: string
  copy_into: string
}

export type ProjectCluster = { id: string; name: string; connected: boolean }

export type ProjectList = { experimental: boolean; clusters: ProjectCluster[]; projects: Project[] }

export type { Place }

export type Places = { home: string; places: Place[]; storage: Place[] }

export type Folder = { path: string; home: string; folders: string[] }

export type CopyTarget = ProjectCluster & { globus_missing: string; globus_cant?: string; same?: boolean }  // same: the project's own

export type CopyTargets = { name: string; copy_to: string; copy_into: string; targets: CopyTarget[] }

export type CopyPlan = {
  parts: { name: string; size: number; keep: boolean }[]
  chats: { id: string; name: string; size: number }[]
  parts_error: string
  chats_error: string
}

export type Transfer = {
  id: string
  title: string
  done: number
  total: number
  status: string
  finished: boolean
  error: string
  cancelling?: boolean  // a cancel is asked and the copy still runs
  cancelled?: boolean  // it ended by a cancel
}

/** projects.status: by project path, for git folders only. changed -1: git took too long to count. */
export type GitStatus = Record<string, { branch: string; changed: number }>

/** What a new project starts from; the backend's names for them (projects.create), shown as TEMPLATE_WORDS. */
export const TEMPLATES = ['Empty', 'LaTeX paper', 'Python'] as const
export const TEMPLATE_WORDS = { 'Empty': 'app.projects.template.empty', 'LaTeX paper': 'app.projects.template.latex',
  'Python': 'app.projects.template.python' } as const satisfies Record<(typeof TEMPLATES)[number], TextKey>

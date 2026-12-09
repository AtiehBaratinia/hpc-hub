// Run on several clusters (hpc_hub/api/methods/multirun.py): the runs in your projects and a run's board.

export type RunCluster = { id: string; name: string; rank: number | null; agent: string }

export type RunSummary = {
  id: string  // r3fa91c
  project: string
  cluster: string  // where its project was found: the board is read from there
  cluster_name: string
  folder: string
  created: number  // epoch seconds
  jobs: number
  clusters: RunCluster[]
}

export type RunList = { runs: RunSummary[]; errors: string[] }

/** One job's copy on one cluster. */
export type Cell = 'waiting' | 'running' | 'cancelled' | 'tie' | 'failed' | 'fixed' | 'done' | 'lost'

export type Board = {
  // a cluster the job is too big for has no cell; claimed_by: the cluster that has the job ("" while nobody does)
  jobs: { name: string; cells: Record<string, Cell | string>; claimed_by?: string }[]
  // kind: "scrontab", "job:<slurm id>" (a small watcher job), "" when not known
  watchers: Record<string, { agent: string; last_look: number | null; kind?: string }>
  notes: { time: string; who: string; text: string }[]
  events: string[]  // "<epoch> <cluster> <kind> <job> <text>"
  clusters?: Record<string, { answered: boolean; error: string }>
}

// missing: the run's clusters not connected; unread: why a connected one's part couldn't be read
export type RunStatus = { board: Board; checked: number; missing: string[]; unread?: string[] }

// The chat's Turbo window (multirun.picker): every cluster HPC Hub knows, for the chat's project.
export type PickAccount = { name: string; qos: string[]; default_qos: string; ended: string }

export type PickRow = {
  id: string
  name: string
  connected: boolean
  here: boolean  // the chat's own cluster: the project is there, so it is always used and its folder stays
  use: boolean
  rank: number  // 1 = best
  folder: string
  agent: 'claude' | 'codex'
  known: boolean  // what Slurm allows was read at a sign-in
  account: string
  accounts: PickAccount[]
  qos: string
  free_qos: string[]
  cores: number | null
  memory_gb: number | null
}

export type Picker = { project: string; rows: PickRow[] }

/** One group's SUs, where the cluster sets a limit. */
export type SuLeft = { left: number; cap: number }

export type Pick = { id: string; rank: number; folder: string; account: string; qos: string; agent: string }

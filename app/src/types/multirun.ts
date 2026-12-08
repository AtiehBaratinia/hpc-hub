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
  jobs: { name: string; cells: Record<string, Cell | string> }[]
  watchers: Record<string, { agent: string; last_look: number | null }>
  notes: { time: string; who: string; text: string }[]
  events: string[]  // "<epoch> <cluster> <kind> <job> <text>"
}

export type RunStatus = { board: Board; checked: number; missing: string[] }

// Your open tabs kept on each cluster in ~/.hpc-hub/workspace.json (hpc_hub/terminals/workspace.py), as
// workspace.read answers them.

/** live: running at the last look; ended: it finished by itself; gone: it died with its node (its job ended). */
export type KeptState = 'live' | 'ended' | 'gone'

export type KeptTab = {
  session: string
  kind: 'tmux' | 'screen'
  title: string
  color: string
  node: string
  job: string
  folder: string
  state: KeptState
  ended: number  // when HPC Hub saw it end (epoch seconds); 0 while live
}

/** A job whose sessions died: how it ended and its size, from sacct (any of it may be missing). */
export type DeadJob = {
  state?: string  // TIMEOUT, CANCELLED, NODE_FAIL, ...
  end?: number
  cpus?: number
  mem_gb?: number
  time?: string  // Slurm's limit: 04:00:00, 1-00:00:00
  partition?: string
  node?: string
  gpus?: number
  gpu_type?: string
}

export type Workspace = {
  tabs: KeptTab[]
  jobs: Record<string, DeadJob>
  offered: string[]  // what Bring back lists: the sessions that died with the last node
  last: string  // that node's job
  by: string  // the computer that saved it last
  updated: number
}

export const EMPTY: Workspace = { tabs: [], jobs: {}, offered: [], last: '', by: '', updated: 0 }

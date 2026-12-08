// Demo data for Run on several clusters: one made-up run of the thesis project on Wulver and Yale, as
// multirun.runs and multirun.status send it, so the Jobs page shows its board.
import type { RunList, RunStatus } from '../types/multirun'
import type { Started } from '../types/tools'

const now = Math.floor(Date.now() / 1000)
const FOLDER = '/mmfs1/project/mygroup/jdoe/thesis'

const runs: RunList = {
  runs: [{ id: 'r3fa91c', project: 'thesis', cluster: 'wulver', cluster_name: 'Wulver (NJIT)', folder: FOLDER,
    created: now - 5 * 3600, jobs: 7, clusters: [
      { id: 'wulver', name: 'Wulver (NJIT)', rank: 1, agent: 'claude' },
      { id: 'yale', name: 'Yale Bouchet', rank: 2, agent: 'codex' }] }],
  errors: [],
}

// [job, Wulver's copy, Yale's copy ('' when the job is too big for Yale's nodes), the cluster that has it]
const cells: [string, string, string, string][] = [
  ['g01', 'done', 'cancelled', 'wulver'], ['g02', 'lost', 'running', 'yale'], ['g03', 'running', 'lost', 'wulver'],
  ['g04', 'running', 'tie', 'wulver'], ['g05', 'fixed', 'waiting', ''], ['g06', 'waiting', 'waiting', ''],
  ['g07', 'waiting', '', ''],
]

function status(): RunStatus {
  return {
    board: {
      jobs: cells.map(([name, wulver, yale, by]) => ({ name, cells: (yale ? { wulver, yale } : { wulver }) as Record<string, string>,
        claimed_by: by })),
      watchers: { wulver: { agent: 'claude', last_look: now - 140, kind: 'scrontab' },
        yale: { agent: 'codex', last_look: now - 260, kind: 'job:4471' } },
      notes: [{ time: '2026-12-08 10:42', who: 'Claude on Wulver',
        text: 'g05 ran out of memory at 64G. Raised --mem to 96G in run.slurm and submitted it again.' }],
      events: [
        `${now - 5 * 3600} wulver submitted g01 7 jobs`, `${now - 5 * 3600 + 20} yale submitted g01 7 jobs`,
        `${now - 4 * 3600} wulver claimed g01 started first`,
        `${now - 4 * 3600 + 30} yale cancelled g01 claimed by wulver`,
        `${now - 3 * 3600} yale claimed g02 started first`,
        `${now - 3 * 3600 + 40} wulver claimed g04 started 50 s after yale`,
        `${now - 3 * 3600 + 90} yale tie-yield g04 Wulver is ranked higher`,
        `${now - 2 * 3600} wulver failed g05 OUT_OF_MEMORY`, `${now - 2 * 3600 + 300} wulver fixed g05 --mem 96G`,
        `${now - 2 * 3600 + 310} wulver resubmitted g05`, `${now - 3600} wulver finished g01`,
      ],
    },
    checked: Math.floor(Date.now() / 1000),
    missing: [],
    unread: [],
  }
}

const started = (): Started => ({ argv: ['ssh', '-tt', 'jdoe@wulver'], name: `hpchub-claude-123456-${now}`,
  node: 'n0042', title: 'Claude · Several clusters', color: '#d97757' })

export const answers: Record<string, unknown> = {
  'multirun.runs': runs,
  'multirun.status': status,
  'multirun.stop': { stopped: true, result: null },
  'multirun.start': started,
  'multirun.chats': null,
}

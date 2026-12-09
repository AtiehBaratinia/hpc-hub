// Demo data for Run on several clusters: one made-up run of the thesis project on Wulver and Yale, as
// multirun.runs and multirun.status send it, so the Jobs page shows its board.
import type { Pick, Picker, PickRow, RunList, RunStatus } from '../types/multirun'
import { demoConnected } from './clusters'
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

// The chat's Turbo window: Wulver (the chat's own, with low, normal and high to pick from), Yale (one QoS) and SDSC
// (not connected: its row fills in once it is). Accounts and SUs are made up.
let picks: Pick[] = []
const home = (folder: string) => folder.replace(/^\/home\/jdoe/, '~')
const NAMES: Record<string, string> = { wulver: 'Wulver (NJIT)', yale: 'Yale Bouchet', sdsc: 'SDSC Expanse' }

function pickRows({ cluster, folder }: { cluster: string; folder: string }): Picker {
  const base = (id: string): PickRow => ({ id, name: NAMES[id], connected: demoConnected(id), here: id === cluster,
    use: id === cluster || demoConnected(id), rank: 0, folder: id === cluster ? folder : home(folder), agent: 'claude',
    known: false, account: '', accounts: [], qos: '', free_qos: [], cores: null, memory_gb: null })
  const full: Record<string, PickRow> = {
    wulver: { ...base('wulver'), known: true, account: 'abc123', qos: 'normal', free_qos: ['low'], cores: 128, memory_gb: 500,
      accounts: [{ name: 'abc123', qos: ['low', 'normal', 'high'], default_qos: 'normal', ended: '' },
        { name: 'ab12', qos: ['low', 'normal'], default_qos: 'normal', ended: '' },
        { name: '2025-fall-cs-100-jdoe', qos: ['course'], default_qos: '', ended: 'fall 2025' }] },
    yale: { ...base('yale'), known: true, account: 'pi_jdoe', qos: 'normal', cores: 64, memory_gb: 248, agent: 'codex',
      accounts: [{ name: 'pi_jdoe', qos: ['normal'], default_qos: 'normal', ended: '' }] },
    sdsc: demoConnected('sdsc') ? { ...base('sdsc'), known: true, account: 'abc123', qos: 'shared-normal', cores: 128,
      memory_gb: 248, accounts: [{ name: 'abc123', qos: ['shared-normal'], default_qos: 'shared-normal', ended: '' }] }
      : base('sdsc'),
  }
  const saved = new Map(picks.map((p) => [p.id, p]))
  const rows = Object.keys(NAMES).map((id) => {
    const p = saved.get(id)
    return p ? { ...full[id], use: true, folder: id === cluster ? folder : p.folder, account: p.account || full[id].account,
      qos: p.qos || full[id].qos, agent: p.agent as PickRow['agent'] } : { ...full[id], use: saved.size ? id === cluster : full[id].use }
  })
  rows.sort((a, b) => (saved.get(a.id)?.rank ?? 99) - (saved.get(b.id)?.rank ?? 99))
  return { project: folder.split('/').pop() ?? folder, rows: rows.map((r, i) => ({ ...r, rank: i + 1 })) }
}

const SU: Record<string, Record<string, { left: number; cap: number }>> = {
  wulver: { abc123: { left: 182_400, cap: 300_000 }, ab12: { left: 9_150, cap: 50_000 } },
  sdsc: { abc123: { left: 41_000, cap: 100_000 } },
}

function savePicks({ picked }: { picked: Pick[] }) {
  picks = picked
  const word = (v: string) => v || 'default'
  const items = picked.map((p) => `${p.rank}. ${NAMES[p.id]} [${p.id}] (account ${word(p.account)}; priority ${word(p.qos)}; `
    + `folder ${word(p.folder)}; watcher ${p.agent === 'codex' ? 'Codex' : 'Claude'}).`)
  return { picked, message: `Use these clusters, in this order: ${items.join(' ')} HPC Hub keeps them: hpchub clusters lists them under "picked".` }
}

export const answers: Record<string, unknown> = {
  'multirun.picker': pickRows,
  'multirun.su': ({ cluster }: { cluster: string }) => ({ accounts: SU[cluster] ?? {} }),
  'multirun.save_picks': savePicks,
  'multirun.runs': runs,
  'multirun.status': status,
  'multirun.stop': { stopped: true, result: null },
  'multirun.start': started,
  'multirun.chats': null,
}

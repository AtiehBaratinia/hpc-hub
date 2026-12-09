// The Turbo window's rows (multirun.picker): their order, the account and QoS picked on each, and what goes back
// to the backend (multirun.save_picks). No React here, so the rules are tested on their own.
import type { Pick, PickAccount, PickRow } from '../../types/multirun'

const ranked = (rows: PickRow[]): PickRow[] => rows.map((r, i) => (r.rank === i + 1 ? r : { ...r, rank: i + 1 }))

/** Row i one place up (by -1) or down (by 1); ranks follow the order. */
export function moved(rows: PickRow[], i: number, by: -1 | 1): PickRow[] {
  const j = i + by
  if (i < 0 || j < 0 || i >= rows.length || j >= rows.length) return rows
  const out = [...rows]
  ;[out[i], out[j]] = [out[j], out[i]]
  return ranked(out)
}

export const accountOf = (r: PickRow): PickAccount | undefined => r.accounts.find((a) => a.name === r.account)

/** The QoS to choose from, only when the account has more than one; none: no choice is shown. */
export function qosChoices(r: PickRow): string[] {
  const qos = accountOf(r)?.qos ?? []
  return qos.length > 1 ? qos : []
}

/** Another account: its own default QoS, unless the one picked is one it takes too. */
export function withAccount(r: PickRow, name: string): PickRow {
  const a = r.accounts.find((x) => x.name === name)
  if (!a) return { ...r, account: name }
  return { ...r, account: name, qos: a.qos.includes(r.qos) ? r.qos : a.default_qos }
}

/** The picker read again (a cluster connected meanwhile): what you changed stays, what Slurm says comes in. Your
 * order stays; a cluster new to the list goes last. */
export function merged(old: PickRow[], fresh: PickRow[]): PickRow[] {
  const by = new Map(fresh.map((r) => [r.id, r]))
  const out: PickRow[] = []
  for (const o of old) {
    const f = by.get(o.id)
    if (!f) continue
    by.delete(o.id)
    const filled = !o.account && !!f.account  // its account wasn't known before: the backend's pick comes in
    out.push({ ...f, use: o.use, folder: o.folder, agent: o.agent, rank: o.rank,
      account: filled ? f.account : o.account, qos: filled || !o.qos ? f.qos : o.qos })
  }
  return ranked([...out, ...by.values()])
}

/** The ticked clusters, in their order, as multirun.save_picks takes them. */
export const picked = (rows: PickRow[]): Pick[] => rows.filter((r) => r.use || r.here).map((r, i) => ({
  id: r.id, rank: i + 1, folder: r.folder.trim(), account: r.account, qos: r.qos, agent: r.agent }))

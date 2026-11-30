// A long message from the backend comes in parts (hpc_hub/api/server.py send), so it never holds the one pipe to
// the window for long: a terminal's output and small answers go out between its parts.

export type Part = { n: number; i: number; of: number; s: string }

export class Parts {
  private got = new Map<number, { of: number; s: string[]; have: number }>()

  /** One part in; the whole message's line once every part of it is here, else null. */
  take(p: Part): string | null {
    if (!(p.of > 0) || !(p.i >= 0 && p.i < p.of)) return null
    let m = this.got.get(p.n)
    if (!m) { m = { of: p.of, s: new Array<string>(p.of), have: 0 }; this.got.set(p.n, m) }
    if (m.s[p.i] === undefined) { m.s[p.i] = p.s; m.have++ }
    if (m.have < m.of) return null
    this.got.delete(p.n)
    return m.s.join('')
  }

  get waiting() { return this.got.size }
}

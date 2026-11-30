// 2026-11-30: long backend messages come in parts, so one never holds the pipe to the window (Windows lag report)
import { describe, expect, it } from 'vitest'

import pty from './components/terminals/pty.ts?raw'
import rpc from './rpc.ts?raw'
import server from '../../hpc_hub/api/server.py?raw'
import { Parts } from './rpcParts'

const split = (line: string, n: number, size: number) => {
  const of = Math.ceil(line.length / size)
  return Array.from({ length: of }, (_, i) => ({ n, i, of, s: line.slice(i * size, (i + 1) * size) }))
}

describe('a long message in parts', () => {
  const whole = JSON.stringify({ jsonrpc: '2.0', id: 3, result: { pdf: 'x'.repeat(300), name: 'caf\\u00e9' } })
  it('comes back whole once its last part is in, in any order', () => {
    const p = new Parts()
    const parts = split(whole, 1, 64)
    const shuffled = [parts[2], parts[0], ...parts.slice(3), parts[1]]
    const got = shuffled.map((x) => p.take(x))
    expect(got.slice(0, -1).every((g) => g === null)).toBe(true)
    expect(got.at(-1)).toBe(whole)
    expect(JSON.parse(got.at(-1)!).result.pdf.length).toBe(300)
    expect(p.waiting).toBe(0)  // nothing kept after
  })
  it('two at once, their parts mixed, each comes back whole', () => {
    const p = new Parts()
    const other = JSON.stringify({ id: 4, result: 'y'.repeat(200) })
    const a = split(whole, 1, 50), b = split(other, 2, 50)
    const done: string[] = []
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      for (const x of [a[i], b[i]]) if (x) { const w = p.take(x); if (w) done.push(w) }
    }
    expect(done.sort()).toEqual([whole, other].sort())
  })
  it('a part sent twice or out of range changes nothing', () => {
    const p = new Parts()
    const parts = split(whole, 5, 100)
    expect(p.take(parts[0])).toBe(null)
    expect(p.take(parts[0])).toBe(null)
    expect(p.take({ n: 5, i: 99, of: parts.length, s: 'bad' })).toBe(null)
    let last: string | null = null
    for (const x of parts.slice(1)) last = p.take(x)
    expect(last).toBe(whole)
  })
})

describe('the wiring', () => {
  it('the window puts parts back together and the backend sends them', () => {
    expect(rpc).toContain("if (m.method === 'part' && m.params)")
    expect(server).toContain('"method": "part"')
  })
  it('keys typed into a Windows terminal go at once, numbered, without waiting for an answer', () => {
    expect(pty).toContain("return notify('terminals.write', { id: -id, data, seq })")
    expect(pty).not.toContain("await call('terminals.write'")
  })
})

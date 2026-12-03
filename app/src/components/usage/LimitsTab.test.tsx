// 2026-12-03, the owner: the Limits tab should say how many jobs may run, and be submitted, at once, and it was very
// slow: it now shows what Slurm said last time at once, while it asks again.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import usage from '../../pages/Usage.tsx?raw'
import type { Guide } from '../../types/usage'
import { LimitsTab } from './LimitsTab'

const guide: Guide = { known: true, others: 0, queues: [{
  name: 'shared', default: true, up: true, nodes: 4, longest: 2880, default_time: null, max_nodes: 1, cores: 128,
  cores_per_node: 128, memory_gb: 243, mem_per_core_gb: null, default_mem_per_core_gb: null, gpus: [],
  whole_nodes: false, can_be_stopped: false, billing: null }],
qos: [
  { name: 'normal', longest: 2880, per_job: {}, per_user: {}, factor: 1, queues: ['shared'], running: 32, submitted: 64 },
  { name: 'preempt', longest: 2880, per_job: {}, per_user: {}, factor: 1, queues: ['shared'], running: null,
    submitted: 128 },
  { name: 'old', longest: 60, per_job: {}, per_user: {}, factor: 1, queues: ['shared'] },  // an older backend
],
accounts: [{ name: 'ab12', running: 4, submitted: null }, { name: 'cd34', running: 10, submitted: 50 }] } as Guide

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'")
const draw = (g: Guide) => renderToStaticMarkup(<LimitsTab guide={g} error="" />)
/** The cells of the row that starts with name, as text. */
const cells = (html: string, name: string) => {
  const row = html.split('<tr').find((r) => text('<tr' + r).startsWith(name)) ?? ''
  return row.split(/<td[^>]*>/).slice(1).map(text)
}

describe('Limits: jobs at once', () => {
  it('each priority says how many jobs may run, and be submitted, at once', () => {
    const html = draw(guide)
    expect(text(html)).toContain('Running at once')
    expect(text(html)).toContain('Submitted at once')
    expect(cells(html, 'normal').slice(4, 6)).toEqual(['32', '64'])
    expect(cells(html, 'preempt').slice(4, 6)).toEqual(['No limit', '128'])
    expect(cells(html, 'old').slice(4, 6)).toEqual(['No limit', 'No limit'])
  })

  it("your group's own limit is said under Priorities", () => {
    expect(text(draw(guide))).toContain('Your group ab12 allows 4 running at once. '
      + 'Your group cd34 allows 10 running and 50 submitted at once.')
  })

  it('what Slurm said last time shows at once, and says it is being checked', () => {
    const html = draw({ ...guide, saved: true })
    expect(text(html)).toContain('as Slurm said last time. Checking it again now')
    expect(cells(html, 'normal').length).toBeGreaterThan(0)
    expect(usage).toContain('{ cluster: id, saved: true }')
    expect(usage).toContain('guide={guide.data ?? (savedGuide.data?.known ? savedGuide.data : null)}')
  })
})

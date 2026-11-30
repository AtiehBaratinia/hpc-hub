// What the app parses before its first screen, read from the source (these unit tests run without a page).
// The first load was 945 KB of script: xterm (terminal tabs, 340 KB) came with it through tools/run.ts, and the demo's
// made-up answers (140 KB) through rpc.ts, though the app itself never uses them. Now both load only when needed.
import { describe, expect, it } from 'vitest'

import rpc from './rpc.ts?raw'
import run from './components/tools/run.ts?raw'

const staticImports = (src: string) => [...src.matchAll(/^import (?!type\b)[^\n]* from '([^']+)'/gm)].map((m) => m[1])

describe('the first load', () => {
  it('terminal tabs (and xterm) load when a terminal opens, not with the app', () => {
    expect(staticImports(run)).not.toContain('../terminals/tabs')
    expect(run).toContain("const tabs = () => import('../terminals/tabs')")
    expect(run).toContain("(await tabs()).openTmux(cluster, c)")
    expect(run).toMatch(/void tabs\(\)\.then\(\(t\) => \{\s+t\.openCommand\(/)
  })

  it("the demo's answers load only outside the app (a plain browser)", () => {
    expect(staticImports(rpc).filter((m) => m.startsWith('./demo/'))).toEqual([])
    expect(rpc).toContain("const demo = inTauri ? null : Promise.all([import('./demo/index'), import('./demo/events')])")
    // its pushed events still reach on(), registered before the first answer comes back
    expect(rpc).toContain('events.onDemoEvent((name, data) => listeners.get(name)?.forEach((fn) => fn(data)))')
    expect(rpc).toContain('return demo.then((d) => d.demoCall<T>(method, params))')
  })

  it('the rule finds a static import when there is one', () => {
    expect(staticImports("import { a } from './x'\nimport type { B } from './y'\n")).toEqual(['./x'])
  })
})

// The Jobs filters stay in sight (owner, 2026-12-02, 0.2.7: "this part is broken", the filter row under the header),
// read from the source: these unit tests run without a page.
import { describe, expect, it } from 'vitest'

import app from '../App.tsx?raw'
import footer from '../components/jobs/JobsFooter.tsx?raw'
import jobs from './Jobs.tsx?raw'

describe('Jobs page', () => {
  it('pins its filters under the header and its footer at the bottom', () => {
    expect(jobs).toMatch(/className="sticky top-0 z-20 flex shrink-0 items-center gap-2 bg-window/)
    expect(footer).toMatch(/<footer className="sticky bottom-0 z-20 /)
  })

  it('starts every page at its top', () => {
    expect(app).toMatch(/<div ref={pageArea} className="min-h-0 flex-1 overflow-auto">/)
    expect(app).toMatch(/useEffect\(\(\) => { pageArea\.current\?\.scrollTo\({ top: 0 }\) }, \[page\]\)/)
  })
})

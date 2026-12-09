import { describe, expect, it } from 'vitest'

import { movedPath } from './movedPath'
import store from './store.ts?raw'

describe('where an open file is after a move', () => {
  it('follows the file, or a file inside a moved folder', () => {
    expect(movedPath('/h/k/report.pdf', '/h/k/report.pdf', '/h/k/papers/report.pdf')).toBe('/h/k/papers/report.pdf')
    expect(movedPath('/h/k/src/a/b.c', '/h/k/src', '/h/k/old/src')).toBe('/h/k/old/src/a/b.c')
    expect(movedPath('/h/k/src2/x', '/h/k/src', '/h/k/old/src')).toBeNull()  // only starts the same
    expect(store).toContain('export function movedFiles(cluster: string, from: string, to: string)')
    expect(movedPath('/h/k/other.pdf', '/h/k/report.pdf', '/h/k/papers/report.pdf')).toBeNull()
  })
})

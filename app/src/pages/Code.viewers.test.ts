// 2026-12-01: main.pdf, opened from the Code page's tree, showed as an empty read-only text ("Not a text file").
import { describe, expect, it } from 'vitest'

import { kindOf } from '../components/files/format'
import code from './Code.tsx?raw'

describe('the Code page opens PDFs and pictures in their viewers', () => {
  it('tells a file kind by its name', () => {
    expect(kindOf('/home/jdoe/survey/main.pdf')).toBe('pdf')
    expect(kindOf('MAIN.PDF')).toBe('pdf')
    expect(kindOf('plot.png')).toBe('image')
    expect(kindOf('main.tex')).toBe('code')
    expect(kindOf('notes.txt')).toBe('text')
  })

  it('sends the tree, Go to file, links and Ask all through the same choice', () => {
    expect(code).toContain("if (k === 'pdf') setDialog(<PdfDialog")
    expect(code).toContain("else if (k === 'image') setDialog(<ImageDialog")
    expect(code).toContain('const openPath = (path: string) => show(cluster, path)')
    expect(code).toContain('show(params.cluster, params.path')
    expect(code).toContain('onOpenFile={(c, p) => show(c, p)}')
  })
})

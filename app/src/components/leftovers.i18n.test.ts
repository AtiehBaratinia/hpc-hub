import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { en, setLanguage, t } from '../i18n'
import filesPage from '../pages/FilesPage.tsx?raw'
import theme from '../theme.ts?raw'
import { TEMPLATE_WORDS, TEMPLATES } from '../types/projects'
import { AGENT_NAMES, sessionKind } from '../types/terminals'
import { detect } from './code/languages'
import { Tick } from './e/Tick'
import local from './files/local.ts?raw'

// Words that were English in the code: shown in the app's language now, identifiers kept as they were.
afterEach(() => setLanguage('en', en))

describe('words that were left in the code', () => {
  it('read in English as before', () => {
    expect(detect('job.sh', '#!/bin/bash\n#SBATCH -n 1').name).toBe('Slurm script')
    expect(detect('notes').name).toBe('Text')
    expect(AGENT_NAMES.ask).toBe('Ask all')
    expect(sessionKind({ agent: '', command: 'bash' })).toBe('Terminal')
    expect(TEMPLATES.map((x) => t(TEMPLATE_WORDS[x]))).toEqual(['Empty', 'LaTeX paper', 'Python'])
    expect(renderToStaticMarkup(createElement(Tick, { on: true }))).toContain('aria-label="Chosen"')
  })
  it('come in another language', () => {
    setLanguage('xx', { code: { languages: { names: { text: 'Klartext' } } }, common: { chosen: 'Gewählt' },
      terminals: { tools: { open: { terminal: 'Konsole' } } }, app: { projects: { template: { empty: 'Leer' } } } })
    expect(detect('notes').name).toBe('Klartext')
    expect(sessionKind({ agent: 'term', command: '' })).toBe('Konsole')
    expect(t(TEMPLATE_WORDS.Empty)).toBe('Leer')
    expect(TEMPLATES[0]).toBe('Empty')  // what the backend gets (projects.create) stays the same
    expect(renderToStaticMarkup(createElement(Tick, { on: true }))).toContain('aria-label="Gewählt"')
  })
  it('no English left where it was shown', () => {
    expect(filesPage).not.toMatch(/title: 'Browse'|label="Files"/)
    expect(theme).not.toMatch(/label: '|note: '/)
    expect(local).toContain('x.local !== undefined')  // an upload or download by the backend's flag, not its words
  })
})

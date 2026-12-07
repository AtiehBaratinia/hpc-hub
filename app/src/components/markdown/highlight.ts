// A code block's colors, from the editor's own parsers and color rules (code/colors.ts): the page shows code as the
// Code page does. Loaded with the first code block, so a page without code never loads CodeMirror's languages.

import { Language, LanguageSupport } from '@codemirror/language'
import type { Extension } from '@codemirror/state'
import { highlightTree, tagHighlighter } from '@lezer/highlight'

import { ensureVars, RULES } from '../code/colors'
import { detect, loadLanguage, type LangId } from '../code/languages'
import { noted } from '../report/recent'

export type Token = { from: number; to: number; cls: string }

const highlighter = tagHighlighter(RULES.map((r, i) => ({ tag: r.tag, class: `md-tok${i}` })))

let styled = false
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
function ensureStyle() {
  if (styled || typeof document === 'undefined') return
  styled = true
  ensureVars()
  const style = document.createElement('style')
  style.dataset.hpchub = 'markdown-code'
  style.textContent = RULES.map((r, i) => `.md-tok${i}{${Object.entries(r).filter(([k]) => k !== 'tag')
    .map(([k, v]) => `${kebab(k)}:${v}`).join(';')}}`).join('\n')
  document.head.appendChild(style)
}

// what people write after ``` mapped to the editor's languages; anything else is read as a file extension
const NAMES: Record<string, LangId> = {
  python: 'python', python3: 'python', py: 'python', ipython: 'python', sh: 'shell', bash: 'shell', shell: 'shell',
  zsh: 'shell', console: 'shell', 'c++': 'cpp', cuda: 'cuda', yml: 'yaml', md: 'markdown', markdown: 'markdown',
  fortran: 'fortran', julia: 'julia', octave: 'matlab', matlab: 'matlab', tex: 'latex', latex: 'latex',
  bibtex: 'bibtex', make: 'makefile', makefile: 'makefile', slurm: 'slurm', sbatch: 'slurm', cmake: 'cmake',
}

/** The editor's language for a code block's info string ("bash", "py", "c++"), or null for plain text. */
export function langOf(info: string): LangId | null {
  const name = info.trim().split(/\s/)[0].toLowerCase()
  if (!name) return null
  const id = NAMES[name] ?? detect(`code.${name}`).id
  return id === 'plain' || id === 'ipynb' ? null : id
}

const languages = new Map<LangId, Promise<Language | null>>()
const languageOf = (ext: Extension): Language | null =>
  ext instanceof LanguageSupport ? ext.language : ext instanceof Language ? ext : null

function language(id: LangId): Promise<Language | null> {
  let p = languages.get(id)
  if (!p) {
    p = loadLanguage(id).then(languageOf).catch(noted(`Could not load the ${id} highlighting`, null))
    languages.set(id, p)
  }
  return p
}

/** The colored pieces of code, or null when its language is unknown (it shows plain). */
export async function tokens(code: string, info: string): Promise<Token[] | null> {
  const id = langOf(info)
  if (!id) return null
  const lang = await language(id)
  if (!lang) return null
  ensureStyle()
  const out: Token[] = []
  highlightTree(lang.parser.parse(code), highlighter, (from, to, cls) => { out.push({ from, to, cls }) })
  return out
}

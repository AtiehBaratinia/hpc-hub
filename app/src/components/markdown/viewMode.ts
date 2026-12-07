// How the Code page shows a Markdown file: the text (Edit), text and page side by side (Split), or the page
// (Preview). The last one you picked is kept on this computer for the next file (the owner's choice, 2026-12-02);
// Preview the first time.

export type MdMode = 'edit' | 'split' | 'preview'

export const MD_MODES: MdMode[] = ['edit', 'split', 'preview']
const KEY = 'hpchub-md-view'

/** A Markdown file by its name: .md, .markdown, R Markdown and Quarto. */
export const isMarkdown = (path: string) => /\.(md|markdown|rmd|qmd)$/i.test(path)

export function lastMdMode(): MdMode {
  try {
    const v = localStorage.getItem(KEY)
    return MD_MODES.includes(v as MdMode) ? v as MdMode : 'preview'
  } catch {  // quiet: no storage (a private window): the default
    return 'preview'
  }
}

export function rememberMdMode(m: MdMode) {
  try { localStorage.setItem(KEY, m) } catch { /* quiet: private window: only for this visit */ }
}

/** Ctrl+Shift+V: the page, or back to the text from it. */
export const toggledMode = (m: MdMode): MdMode => m === 'preview' ? 'edit' : 'preview'

/** Is this key Ctrl+Shift+V (Cmd+Shift+V on a Mac) for the page, not a paste into a terminal or a box? */
export function isPreviewKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean
  target: EventTarget | null }, mac: boolean): boolean {
  if (e.key.toLowerCase() !== 'v' || !e.shiftKey || e.altKey || !(mac ? e.metaKey : e.ctrlKey)) return false
  const t = e.target as Element | null
  return !t?.closest?.('.xterm, input, textarea, select')
}

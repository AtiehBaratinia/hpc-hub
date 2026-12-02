import type { EditorView } from '@codemirror/view'
import { useEffect, useMemo, useRef, type RefObject } from 'react'

import { t } from '../../../i18n'
import { MarkdownView } from '../../markdown/MarkdownView'
import type { EditorHandle } from '../Editor'
import type { OpenFile } from '../store'
import { parentDir } from './text'

type Mark = { line: number; top: number }
const ABOVE = 24  // the block in step sits this far under the top edge

/** The blocks of the page by source line, top to bottom, where each starts in the scrolled box. */
function marks(box: HTMLElement): Mark[] {
  const at = box.getBoundingClientRect().top - box.scrollTop
  const out: Mark[] = []
  for (const el of box.querySelectorAll<HTMLElement>('[data-line]')) {
    const line = Number(el.dataset.line), top = el.getBoundingClientRect().top - at
    const last = out.at(-1)
    if (!last || (line > last.line && top >= last.top)) out.push({ line, top })
  }
  return out
}

/** Where the editor's document starts inside its scrolled box. */
const docTop = (v: EditorView) => v.documentTop - v.scrollDOM.getBoundingClientRect().top + v.scrollDOM.scrollTop

/** The line at the editor's top edge, with how far into it (12.5: halfway down line 12). */
function editorLine(v: EditorView): number {
  const y = Math.max(0, v.scrollDOM.scrollTop - docTop(v))
  const b = v.lineBlockAtHeight(y)
  return v.state.doc.lineAt(b.from).number + Math.min(1, Math.max(0, (y - b.top) / Math.max(1, b.height)))
}

function toEditorLine(v: EditorView, line: number) {
  const doc = v.state.doc
  const n = Math.min(doc.lines, Math.max(1, Math.floor(line)))
  const b = v.lineBlockAt(doc.line(n).from)
  v.scrollDOM.scrollTop = docTop(v) + b.top + (line - Math.floor(line)) * b.height
}

/** The Markdown file as a page, beside the editor (Split) or in its place (Preview). In Split the two scroll in
 *  step, and the block the cursor is in is marked. */
export default function MdPage({ file, split, handle, cursor, onOpen }: { file: OpenFile; split: boolean
  handle: RefObject<EditorHandle | null>; cursor: number; onOpen: (path: string, line?: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const source = useMemo(() => ({ cluster: file.cluster, dir: parentDir(file.path) }), [file.cluster, file.path])
  const lines = file.text.split('\n').length

  // scroll in step: whichever side you scroll leads, the other follows until it rests a moment
  useEffect(() => {
    if (!split) return
    let off = () => {}
    let lead: 'editor' | 'page' | null = null
    let quiet = 0
    const attach = () => {
      const v = handle.current?.view(), pv = box.current
      if (!v || !pv) return false
      const follow = (who: 'editor' | 'page') => () => {
        if (lead && lead !== who) return
        lead = who
        clearTimeout(quiet)
        quiet = window.setTimeout(() => { lead = null }, 150)
        const ms = marks(pv)
        const end = { line: lines + 1, top: pv.scrollHeight }
        if (who === 'editor') {
          const line = editorLine(v)
          const i = ms.findLastIndex((m) => m.line <= line)
          const a = ms[i] ?? { line: 1, top: 0 }, b = ms[i + 1] ?? end
          pv.scrollTop = a.top + ((line - a.line) / Math.max(1, b.line - a.line)) * (b.top - a.top) - ABOVE
        } else {
          const y = pv.scrollTop + ABOVE
          const i = ms.findLastIndex((m) => m.top <= y)
          const a = ms[i] ?? { line: 1, top: 0 }, b = ms[i + 1] ?? end
          toEditorLine(v, a.line + ((y - a.top) / Math.max(1, b.top - a.top)) * (b.line - a.line))
        }
      }
      const fromEditor = follow('editor'), fromPage = follow('page')
      v.scrollDOM.addEventListener('scroll', fromEditor, { passive: true })
      pv.addEventListener('scroll', fromPage, { passive: true })
      off = () => {
        v.scrollDOM.removeEventListener('scroll', fromEditor)
        pv.removeEventListener('scroll', fromPage)
      }
      return true
    }
    // the editor loads on its own (a lazy chunk): wait for it
    const wait = window.setInterval(() => { if (attach()) clearInterval(wait) }, 150)
    if (attach()) clearInterval(wait)
    return () => { clearInterval(wait); clearTimeout(quiet); off() }
  }, [split, handle, file.key, lines])

  // the block the cursor is in, marked on the page
  useEffect(() => {
    const pv = box.current
    if (!pv) return
    for (const el of pv.querySelectorAll('.md-here')) el.classList.remove('md-here')
    if (!split) return
    const here = [...pv.querySelectorAll<HTMLElement>('[data-line]')]
      .filter((el) => Number(el.dataset.line) <= cursor && cursor <= Number(el.dataset.end)).at(-1)
    here?.classList.add('md-here')
  }, [split, cursor, file.text])

  return (
    <div ref={box} className="relative h-full min-w-0 flex-1 overflow-auto bg-view"
      aria-label={t('code.mdPage.label', { name: file.name })}>
      <MarkdownView text={file.text} source={source} lines={split} onOpenFile={onOpen} />
    </div>
  )
}

// LaTeX math in a reply, drawn with KaTeX (as the Reader draws a paper's). Never as HTML from the reply: KaTeX makes
// the markup from the TeX, with \href and other trusted commands off. What KaTeX can't read shows as typed.
import 'katex/dist/katex.min.css'
import katex from 'katex'

const drawn = new Map<string, string>()

export function mathHtml(tex: string, display: boolean): string {
  const key = `${display ? 'D' : 'I'}${tex}`
  let html = drawn.get(key)
  if (html === undefined) {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false,
      output: 'html', maxSize: 20, maxExpand: 200 })
    drawn.set(key, html)
    if (drawn.size > 2000) drawn.delete(drawn.keys().next().value!)
  }
  return html
}

export function TeX({ tex, display = false }: { tex: string; display?: boolean }) {
  return display
    ? <div className="chat-math overflow-x-auto py-1" title={tex} dangerouslySetInnerHTML={{ __html: mathHtml(tex, true) }} />
    : <span className="chat-math" title={tex} dangerouslySetInnerHTML={{ __html: mathHtml(tex, false) }} />
}

import { Check, Copy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { copyText } from '../app/clipboard'
import type { Token } from './highlight'

export type Look = 'page' | 'compact' | 'chat'

function paint(code: string, tokens: Token[]): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const t of tokens) {
    if (t.from > at) out.push(code.slice(at, t.from))
    out.push(<span key={t.from} className={t.cls}>{code.slice(t.from, t.to)}</span>)
    at = t.to
  }
  if (at < code.length) out.push(code.slice(at))
  return out
}

/** A fenced code block in the editor's colors, with a Copy button. children: the <code> as the page drew it (with
 *  what you look for marked), shown as it is while something is marked or until the colors are ready. */
export function CodeBlock({ code, info, look, phone, marked, children }: { code: string; info: string; look: Look
  phone: boolean; marked: boolean; children: ReactNode }) {
  const [painted, setPainted] = useState<{ code: string; info: string; tokens: Token[] } | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!info) return
    let live = true
    import('./highlight').then((m) => m.tokens(code, info))
      .then((tokens) => { if (live && tokens) setPainted({ code, info, tokens }) }).catch(() => {})
    return () => { live = false }
  }, [code, info])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])

  const copy = () => void copyText(code).then(() => setCopied(true)).catch(() => {})
  const colored = !marked && painted && painted.code === code && painted.info === info
  const lang = info.trim().split(/\s/)[0]
  const pre = colored ? <pre><code>{paint(code, painted.tokens)}</code></pre> : <pre>{children}</pre>

  if (look === 'chat') {
    return (
      <div className="md-code group/code relative">
        {pre}
        <button type="button" aria-label="Copy the code" title="Copy the code" onClick={copy}
          className={`absolute top-1.5 right-1.5 rounded-md border border-line-strong bg-window text-xs text-dim ${phone
            ? 'h-8 px-2.5 active:bg-pressed' : 'hidden px-2 py-0.5 group-hover/code:block hover:text-text'}`}>
          {copied ? 'Copied' : 'Copy'}</button>
      </div>
    )
  }
  return (
    <div className="md-code">
      {look === 'page' && (
        <div className="md-code-bar">
          <span>{lang}</span>
          <button type="button" aria-label="Copy the code" title={copied ? 'Copied' : 'Copy the code'} onClick={copy}>
            {copied ? <Check size={13} /> : <Copy size={13} />}</button>
        </div>
      )}
      {pre}
    </div>
  )
}

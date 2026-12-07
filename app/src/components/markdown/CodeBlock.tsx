import { Check, Copy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { t } from '../../i18n'
import { copyText } from '../app/clipboard'
import { noted } from '../report/recent'
import type { Token } from './highlight'

export type Look = 'page' | 'compact' | 'chat'

function paint(code: string, tokens: Token[]): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const tok of tokens) {
    if (tok.from > at) out.push(code.slice(at, tok.from))
    out.push(<span key={tok.from} className={tok.cls}>{code.slice(tok.from, tok.to)}</span>)
    at = tok.to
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
      .then((tokens) => { if (live && tokens) setPainted({ code, info, tokens }) })
        .catch(noted('Could not highlight a code block'))
    return () => { live = false }
  }, [code, info])
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = () => void copyText(code).then(() => setCopied(true)).catch(noted('Could not copy a code block'))
  const colored = !marked && painted && painted.code === code && painted.info === info
  const lang = info.trim().split(/\s/)[0]
  const pre = colored ? <pre><code>{paint(code, painted.tokens)}</code></pre> : <pre>{children}</pre>

  if (look === 'chat') {
    return (
      <div className="md-code group/code relative">
        {pre}
        <button type="button" aria-label={t('code.markdown.copyCode')} title={t('code.markdown.copyCode')} onClick={copy}
          className={`absolute top-1.5 right-1.5 rounded-md border border-line-strong bg-window text-xs text-dim ${phone
            ? 'h-8 px-2.5 active:bg-pressed' : 'hidden px-2 py-0.5 group-hover/code:block hover:text-text'}`}>
          {copied ? t('common.copied') : t('common.copy')}</button>
      </div>
    )
  }
  return (
    <div className="md-code">
      {look === 'page' && (
        <div className="md-code-bar">
          <span>{lang}</span>
          <button type="button" aria-label={t('code.markdown.copyCode')}
            title={copied ? t('common.copied') : t('code.markdown.copyCode')} onClick={copy}>
            {copied ? <Check size={13} /> : <Copy size={13} />}</button>
        </div>
      )}
      {pre}
    </div>
  )
}

// The editor's colors, in a module of their own: the Markdown page colors its code blocks with the same rules
// (markdown/highlight.ts) without loading CodeMirror's view.
import { tags as t, type Tag } from '@lezer/highlight'

const VARS = `
:root {
  --code-keyword: #9141ac; --code-string: #137140; --code-comment: #6f6e73; --code-number: #a34d00;
  --code-function: #1b65c4; --code-type: #0b6f73; --code-meta: #9c4f00; --code-atom: #9141ac;
  --code-property: #1b65c4; --code-heading: #1b65c4; --code-operator: rgb(0 0 6 / 0.62);
  --code-gutter: rgb(0 0 6 / 0.40); --code-active-line: rgb(28 113 216 / 0.06);
  --code-selection: rgb(28 113 216 / 0.22); --code-match: rgb(229 165 10 / 0.30);
  --code-match-current: rgb(230 97 0 / 0.42); --code-flash: rgb(28 113 216 / 0.20);
}
:root[data-theme="dark"] {
  --code-keyword: #dc8add; --code-string: #8ff0a4; --code-comment: #9a9996; --code-number: #ffa348;
  --code-function: #7cb1f0; --code-type: #6bd8db; --code-meta: #f8b26a; --code-atom: #dc8add;
  --code-property: #7cb1f0; --code-heading: #7cb1f0; --code-operator: rgb(255 255 255 / 0.64);
  --code-gutter: rgb(255 255 255 / 0.36); --code-active-line: rgb(124 177 240 / 0.07);
  --code-selection: rgb(124 177 240 / 0.28); --code-match: rgb(229 165 10 / 0.28);
  --code-match-current: rgb(255 163 72 / 0.45); --code-flash: rgb(124 177 240 / 0.22);
}
.cm-code-hidden-panel { display: none; }
@keyframes cm-code-flash { from { background: var(--code-flash); } to { background: transparent; } }
.cm-code-flash { animation: cm-code-flash 1.6s ease-out; }
@media (prefers-reduced-motion: reduce) { .cm-code-flash { animation: none; } }
`

let injected = false

/** The color variables, added to the page the first time an editor opens. */
export function ensureVars() {
  if (injected || typeof document === 'undefined') return
  injected = true
  const style = document.createElement('style')
  style.dataset.hpchub = 'code-editor'
  style.textContent = VARS
  document.head.appendChild(style)
}

export type Rule = { tag: Tag | Tag[]; color?: string; fontStyle?: string; fontWeight?: string; textDecoration?: string }

/** Which color each kind of token gets: the editor's HighlightStyle and the page's code blocks both read this. */
export const RULES: Rule[] = [
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.definitionKeyword], color: 'var(--code-keyword)' },
  { tag: [t.string, t.special(t.string), t.regexp, t.character], color: 'var(--code-string)' },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: 'var(--code-comment)', fontStyle: 'italic' },
  { tag: [t.number, t.integer, t.float], color: 'var(--code-number)' },
  { tag: [t.bool, t.null, t.atom, t.self], color: 'var(--code-atom)' },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)],
    color: 'var(--code-function)' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], color: 'var(--code-type)' },
  { tag: [t.propertyName, t.attributeName, t.labelName], color: 'var(--code-property)' },
  { tag: [t.meta, t.annotation, t.processingInstruction, t.macroName], color: 'var(--code-meta)' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: 'var(--code-operator)' },
  { tag: t.tagName, color: 'var(--code-function)' },
  { tag: t.heading, color: 'var(--code-heading)', fontWeight: '600' },
  { tag: t.strong, fontWeight: '600' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: [t.link, t.url], color: 'var(--code-function)', textDecoration: 'underline' },
  { tag: t.invalid, color: 'var(--color-bad)' },
]


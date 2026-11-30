// Which word a click in the chat landed on, for the dictionary. Only plain text: a link, a path, a button, code or
// anything else the chat already does something with on a click keeps doing that.

const LETTER = /[A-Za-z]/
const PART = /[A-Za-z'’-]/  // inside a word: don't, well-known
export const MAX_WORD = 40

/** Things a click already means something on, and code (commands, file names): no dictionary there. */
export const TAKEN = 'a, button, input, textarea, select, summary, label, [role="button"], [role="menuitem"], ' +
  '[contenteditable="true"], code, pre, kbd, [data-no-dictionary]'

/** The English word around offset in text: { word, start, end }, or null on a space, a number, a symbol, another
 * script, a single letter or something too long to be a word. Quotes and dashes at its ends are left out. */
export function wordAt(text: string, offset: number): { word: string; start: number; end: number } | null {
  let at = offset
  if (!PART.test(text[at] ?? '') && PART.test(text[at - 1] ?? '')) at -= 1  // a click just after its last letter
  if (!PART.test(text[at] ?? '')) return null
  let start = at, end = at + 1
  while (start > 0 && PART.test(text[start - 1])) start -= 1
  while (end < text.length && PART.test(text[end])) end += 1
  while (start < end && !LETTER.test(text[start])) start += 1
  while (end > start && !LETTER.test(text[end - 1])) end -= 1
  if (/[0-9_]/.test(text[start - 1] ?? '') || /[0-9_]/.test(text[end] ?? '')) return null  // k80, run_2: not words
  const word = text.slice(start, end)
  if (word.length < 2 || word.length > MAX_WORD) return null
  return { word, start, end }
}

type Caret = { node: Node; offset: number }

function caretAt(x: number, y: number): Caret | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y)
    return p ? { node: p.offsetNode, offset: p.offset } : null
  }
  const r = d.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

/** The word under a click inside root, with where it is on screen; null when the click wasn't on a plain word. */
export function wordUnder(e: { clientX: number; clientY: number; target: EventTarget | null }, root: Element):
  { word: string; rect: DOMRect } | null {
  const target = e.target instanceof Element ? e.target : null
  if (!target || !root.contains(target) || target.closest(TAKEN)) return null
  const sel = window.getSelection()
  if (sel && !sel.isCollapsed && sel.toString().trim()) return null  // you were selecting text, not clicking a word
  const caret = caretAt(e.clientX, e.clientY)
  if (!caret || caret.node.nodeType !== Node.TEXT_NODE || !root.contains(caret.node)) return null
  if (caret.node.parentElement?.closest(TAKEN)) return null
  const found = wordAt(caret.node.textContent ?? '', caret.offset)
  if (!found) return null
  const range = document.createRange()
  range.setStart(caret.node, found.start)
  range.setEnd(caret.node, found.end)
  const slack = 2
  const rect = [...range.getClientRects()].find((r) => e.clientX >= r.left - slack && e.clientX <= r.right + slack &&
    e.clientY >= r.top - slack && e.clientY <= r.bottom + slack)
  return rect ? { word: found.word, rect } : null  // the caret lands on the nearest word: only a click on it counts
}

const WIDTH = 340
const GAP = 6
const EDGE = 8

/** Where the card goes in a box of this size: under the word when it fits there, else over it. */
export function place(word: { left: number; top: number; bottom: number }, box: { width: number; height: number }) {
  const width = Math.min(WIDTH, box.width - 2 * EDGE)
  const left = Math.max(EDGE, Math.min(word.left, box.width - width - EDGE))
  const under = box.height - word.bottom - GAP - EDGE
  const over = word.top - GAP - EDGE
  return under >= 240 || under >= over
    ? { left, width, top: word.bottom + GAP, maxHeight: Math.min(380, Math.max(120, under)) }
    : { left, width, bottom: box.height - word.top + GAP, maxHeight: Math.min(380, over) }
}

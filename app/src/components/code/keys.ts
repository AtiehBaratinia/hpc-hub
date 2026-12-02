import { cursorCharLeft, cursorCharRight, cursorLineDown, cursorLineUp, indentLess, indentMore, insertTab, redo,
  undo } from '@codemirror/commands'
import type { EditorView } from '@codemirror/view'

import { t, type TextKey } from '../../i18n'
import type { LangId } from './languages'

type KeyAction = {
  id: string
  label: string   // what the key shows
  title: string   // for screen readers and long-press hints
  run: (view: EditorView) => boolean
}

const type = (text: string) => (view: EditorView) => {
  if (view.state.readOnly) return false
  view.dispatch(view.state.replaceSelection(text), { scrollIntoView: true, userEvent: 'input.type' })
  return true
}

/** Tab indents a selection, else types an indent where the cursor is. */
const tab = (view: EditorView) => (view.state.selection.ranges.some((r) => !r.empty) ? indentMore(view) : insertTab(view))

/** The editing keys; title is the text's key, read when the row is made. */
const BASE_KEYS: (Omit<KeyAction, 'title'> & { title: TextKey })[] = [
  { id: 'tab', label: 'Tab', title: 'code.keys.indent', run: tab },
  { id: 'dedent', label: '⇤', title: 'code.keys.dedent', run: indentLess },
  { id: 'left', label: '←', title: 'code.keys.left', run: cursorCharLeft },
  { id: 'right', label: '→', title: 'code.keys.right', run: cursorCharRight },
  { id: 'up', label: '↑', title: 'code.keys.up', run: cursorLineUp },
  { id: 'down', label: '↓', title: 'code.keys.down', run: cursorLineDown },
  { id: 'undo', label: '↶', title: 'code.keys.undo', run: undo },
  { id: 'redo', label: '↷', title: 'code.keys.redo', run: redo },
]

const SYMBOLS: Partial<Record<LangId, string[]>> = {
  python: [':', '(', ')', '[', ']', '=', '_', '#', '"', "'"],
  shell: ['$', '{', '}', '|', '>', '&', ';', '"', "'", '#', '/'],
  c: ['{', '}', ';', '(', ')', '[', ']', '<', '>', '*', '&'],
  fortran: ['(', ')', '=', ',', ':', '!', '*', '%', "'"],
  latex: ['\\', '{', '}', '$', '^', '_', '&', '%', '[', ']'],
  r: ['<-', '(', ')', '[', ']', '%', '$', '"', "'", '#'],
  julia: ['(', ')', '[', ']', '=', '.', ':', '"', '#', '$'],
  matlab: ['(', ')', '[', ']', ';', '%', '.', "'", '='],
  markdown: ['#', '*', '_', '`', '[', ']', '(', ')', '-', '>'],
  json: ['{', '}', '[', ']', ':', ',', '"'],
  yaml: [':', '-', '#', '"', "'", '[', ']', '{', '}'],
}
const SAME: Partial<Record<LangId, LangId>> = { slurm: 'shell', makefile: 'shell', cmake: 'shell', cpp: 'c',
  cuda: 'c', bibtex: 'latex', toml: 'yaml', ipynb: 'json' }
const OTHER = ['(', ')', '[', ']', '{', '}', ':', '=', '"', "'", '#', '-', '/']

function symbolKeys(id: LangId): KeyAction[] {
  const list = SYMBOLS[id] ?? SYMBOLS[SAME[id] ?? 'plain'] ?? OTHER
  return list.map((s) => ({ id: `sym:${s}`, label: s, title: t('code.keys.type', { key: s }), run: type(s) }))
}

/** The phone's key row over the keyboard: editing keys first, then the symbols the language needs most. */
export function keyRow(id: LangId): KeyAction[] {
  return [...BASE_KEYS.map((k) => ({ ...k, title: t(k.title) })), ...symbolKeys(id)]
}

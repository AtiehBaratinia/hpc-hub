// Files dragged onto the Code page's file tree from this computer: which folder they go to. The folder under the
// pointer; a file's own folder when dropped on a file; the open folder anywhere else in the tree (2026-11-30
// report: "I can't drag and drop here", the Files page took drops and Code didn't).

import { t, tn } from '../../../i18n'

/** Tauri gives the pointer in physical pixels; the page works in CSS pixels. */
export const logical = (p: { x: number; y: number }, ratio: number) => ({ x: p.x / (ratio || 1), y: p.y / (ratio || 1) })

/** The folder a drop at this element goes to: its row's data-drop, or null outside the tree. */
export function dropDir(el: Element | null, tree: Element | null): string | null {
  if (!el || !tree || !tree.contains(el)) return null
  return el.closest('[data-drop]')?.getAttribute('data-drop') ?? null
}

const base = (p: string) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p

/** "Uploading notes.txt to sample" / "Uploading 3 items to sample". */
export const uploading = (paths: string[], dir: string) =>
  t('code.treeDrop.uploading', { what: paths.length === 1 ? base(paths[0]) : tn('code.files.items', paths.length),
    dir: base(dir) })

// Files copied in the computer's file manager and pasted on the tree upload too, as if dropped there (2026-12-08
// owner: "I copy a file from my laptop, when I paste it should be pasted in code section").

/** Ctrl+V, or ⌘V on a Mac; not with Shift or Alt (those paste text in other ways). */
export const isPasteKey = (ev: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean },
  mac: boolean) => ev.key.toLowerCase() === 'v' && (mac ? ev.metaKey : ev.ctrlKey) && !ev.shiftKey && !ev.altKey

/** Where Ctrl+V is for text, not files: the editor, a box, a terminal, an open dialog. */
export const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], .cm-editor, [role="dialog"]'
export function typing(target: EventTarget | null): boolean {
  const el = target as { closest?: (s: string) => unknown } | null
  return !!el?.closest?.(TYPING)
}

/** Where a paste goes: the chosen folder, the folder of the chosen file, or the open folder with no row chosen. */
export function pasteDir(row: { path: string; folder: boolean } | null, root: string, parentOf: (p: string) => string) {
  if (!row || !row.path) return root
  return row.folder ? row.path : parentOf(row.path)
}

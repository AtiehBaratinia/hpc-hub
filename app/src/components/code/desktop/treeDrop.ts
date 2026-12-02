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

// Moving files inside the Code page's tree by dragging them onto a folder (2026-12-08 owner: "when I hold a file, I
// should be able to move it"). Pointer events, not the browser's drag and drop: with Tauri's file drop on (files
// dragged in from this computer), the browser's own drag and drop doesn't reach the page on Windows.

/** How far the pointer goes before a press on a row becomes a drag (a smaller move is still a click). */
export const DRAG_PX = 5

export const farEnough = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  Math.abs(to.x - from.x) > DRAG_PX || Math.abs(to.y - from.y) > DRAG_PX

/** A move into dir does something and is allowed: not where they all are already, not into one of them or inside it. */
export function canMove(paths: string[], dir: string | null, parentOf: (p: string) => string): dir is string {
  if (!dir || !paths.length) return false
  if (paths.every((p) => parentOf(p) === dir)) return false
  return !paths.some((p) => dir === p || dir.startsWith(p.endsWith('/') ? p : p + '/'))
}

/** What a press on path drags: the picked rows when it is one of them, else that row alone. */
export const dragged = (path: string, picked: string[] | undefined) => (picked?.includes(path) ? picked : [path])

// The Code page's file panel can be dragged wider or narrower (2026-12-08 owner: "I should have option to change the
// width"); the width is remembered.
export const TREE_WIDTH = 260  // as it was; a double-click on the edge goes back to it
export const TREE_MIN = 180
const KEY = 'code.treeWidth'

/** At least TREE_MIN, at most 60% of the window (the editor keeps the rest). */
export function clampWidth(w: number, windowWidth: number): number {
  const most = Math.max(TREE_MIN, Math.floor(windowWidth * 0.6))
  return Math.round(Math.max(TREE_MIN, Math.min(most, w)))
}

export function savedWidth(windowWidth: number, store: Pick<Storage, 'getItem'> | null = safeStorage()): number {
  const n = Number(store?.getItem(KEY))
  return clampWidth(Number.isFinite(n) && n > 0 ? n : TREE_WIDTH, windowWidth)
}

export function saveWidth(w: number, store: Pick<Storage, 'setItem'> | null = safeStorage()) {
  try { store?.setItem(KEY, String(w)) } catch { /* quiet: no storage */ }
}

/** Arrow keys on the edge: 16 px a press, 64 with Shift. */
export function keyStep(key: string, shift: boolean): number {
  const step = shift ? 64 : 16
  return key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }  // quiet: no storage
}

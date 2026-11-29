// 2026-11-29, owner: download the open file with its own name, and see an .html file in the browser without
// downloading and opening it by hand.
import type { MenuItem } from '../../files/ContextMenu'

/** A page the browser shows: .html or .htm. */
export const isPage = (path: string) => /\.html?$/i.test(path)

/** The tree's right-click menu on a file. */
export function fileMenu(path: string, a: { browse: () => void; download: () => void }): MenuItem[][] {
  return [
    isPage(path) ? [{ label: 'Open in browser', onClick: a.browse }] : [],
    [{ label: 'Download to this computer', onClick: a.download }],
  ]
}

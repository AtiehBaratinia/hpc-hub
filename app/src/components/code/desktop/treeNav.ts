// 2026-12-01, owner: the Code page's file tree should work like Colab's Files pane. Go up a folder with "..", see
// where you are, follow the file you open (a PDF opened and the tree "didn't change"), and right-click any file or
// folder to copy, download and more.
import type { Entry } from '../../../types/files'
import type { MenuItem } from '../../files/ContextMenu'
import { isDir, isText, kind, parent } from '../../files/format'
import { menuFor } from '../../files/menu'
import { isPage } from './here'
import { inside } from './paths'

/** Text and code open in the editor, PDFs and pictures in their viewers; anything else goes to Files. */
export const opens = (e: Entry) => isText(e) || kind(e) === 'pdf' || kind(e) === 'image'
  || /\.(out|err|log|slurm|sbatch|cfg|ini|c|h|cc|cpp|hpp|cu|f|f90|f95|jl|r|m|R)$/i.test(e.name) || !e.name.includes('.')

/** The folder ".." goes to; null at "/" (nothing is above it). */
export const upOne = (root: string): string | null => (!root || root === '/' ? null : parent(root))

export type Crumb = { label: string; path: string }

/** Where the tree is, as parts a click goes back to: "~" and the folders under home, or "/" and each folder. */
export function crumbs(root: string, home: string): Crumb[] {
  const h = home.replace(/\/+$/, '')
  const r = root.replace(/\/+$/, '') || '/'
  const [first, start] = h && h !== '/' && inside(r, h) ? [{ label: '~', path: h }, h] : [{ label: '/', path: '/' }, '']
  let at = start
  return [first, ...r.slice(start.length).split('/').filter(Boolean).map((name) => {
    at = `${at}/${name}`
    return { label: name, path: at }
  })]
}

/** The folders to unfold so path shows in a tree open at root, outermost first; null when it is not under root. */
export function unfold(path: string, root: string): string[] | null {
  if (!root || !inside(path, root) || path.replace(/\/+$/, '') === root.replace(/\/+$/, '')) return null
  let at = root.replace(/\/+$/, '')
  const names = path.slice(at.length).split('/').filter(Boolean).slice(0, -1)
  return names.map((name) => (at = `${at}/${name}`))
}

/** The tree's folder once path opens: root when path is in it, else the closest folder you know that holds it (home,
 *  a project, one opened before), else path's own folder. */
export function followRoot(path: string, root: string, known: string[]): string {
  if (root && inside(path, root)) return root
  const best = known.filter((k) => k && k !== path && inside(path, k)).sort((a, b) => b.length - a.length)[0]
  return best ?? parent(path)
}

export type TreeActions = {
  open: () => void; browse: () => void; root: () => void; copyPath: () => void; download: () => void
  rename: () => void; zip: () => void; copy: () => void; move: () => void; delete: () => void
  newFolder: () => void; upload: () => void; paste: () => void
}

/** The tree's right-click menu: on a file, on a folder, or on empty space (entry null: the tree's folder). The Files
 *  page's menu, less what belongs to that page (Edit in Code, VS Code), with the tree's own Open first. */
export function treeMenu(path: string, entry: Entry | null, canPaste: boolean, a: TreeActions): MenuItem[][] {
  const files = menuFor(entry, canPaste, { ...a, edit: () => {} })
  if (!entry) return files
  const here = [{ label: 'New folder…', onClick: a.newFolder }, { label: 'Upload files here…', onClick: a.upload },
    ...(canPaste ? [{ label: 'Paste here', onClick: a.paste }] : [])]
  const first = isDir(entry) ? [{ label: "Open as the tree's folder", onClick: a.root }]
    : [{ label: 'Open', onClick: a.open }, ...(isPage(path) ? [{ label: 'Open in browser', onClick: a.browse }] : [])]
  return [first, isDir(entry) ? here : [], ...files.slice(1)]
}

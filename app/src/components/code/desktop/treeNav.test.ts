// 2026-12-01, owner: the Code page's tree should work like Colab's Files pane ("I can easily go back folder like
// Colab ... and upload", "when I open a PDF, this place didn't change", "even if I right click I can apply copy or
// download or ...").
import { describe, expect, it, vi } from 'vitest'

import code from '../../../pages/Code.tsx?raw'
import type { Entry } from '../../../types/files'
import bar from './TreeBar.tsx?raw'
import tree from './Tree.tsx?raw'
import { crumbs, opens, followRoot, treeMenu, unfold, upOne, type TreeActions } from './treeNav'

const f = (name: string): Entry => ({ name, kind: 'f', size: 1, mtime: 0 })
const d = (name: string): Entry => ({ name, kind: 'd', size: 4096, mtime: 0 })

describe('".." goes up one level', () => {
  it('to the folder the tree is in', () => {
    expect(upOne('/home/jdoe/projects/climate-model')).toBe('/home/jdoe/projects')
    expect(upOne('/home/jdoe/projects/')).toBe('/home/jdoe')
    expect(upOne('/home')).toBe('/')
  })
  it('not above /', () => {
    expect(upOne('/')).toBe(null)
    expect(upOne('')).toBe(null)
  })
})

describe('the path line over the tree', () => {
  const home = '/home/jdoe'
  it('starts at ~ under home', () => {
    expect(crumbs('/home/jdoe/projects/climate-model', home)).toEqual([
      { label: '~', path: '/home/jdoe' }, { label: 'projects', path: '/home/jdoe/projects' },
      { label: 'climate-model', path: '/home/jdoe/projects/climate-model' }])
    expect(crumbs('/home/jdoe', home)).toEqual([{ label: '~', path: '/home/jdoe' }])
  })
  it('starts at / anywhere else, or before home is known', () => {
    expect(crumbs('/scratch/jdoe', home)).toEqual([
      { label: '/', path: '/' }, { label: 'scratch', path: '/scratch' }, { label: 'jdoe', path: '/scratch/jdoe' }])
    expect(crumbs('/home', home)).toEqual([{ label: '/', path: '/' }, { label: 'home', path: '/home' }])
    expect(crumbs('/home/jdoe/data', '')).toHaveLength(4)
    expect(crumbs('/', home)).toEqual([{ label: '/', path: '/' }])
  })
  it('does not take a look-alike of home for home', () => {
    expect(crumbs('/home/jdoe2/x', home)[0]).toEqual({ label: '/', path: '/' })
  })
})

describe('the tree shows the file you open', () => {
  it('unfolds the folders between the tree and the file', () => {
    expect(unfold('/home/jdoe/projects/climate-model/src/model.py', '/home/jdoe'))
      .toEqual(['/home/jdoe/projects', '/home/jdoe/projects/climate-model', '/home/jdoe/projects/climate-model/src'])
    expect(unfold('/home/jdoe/paper_draft.pdf', '/home/jdoe')).toEqual([])
    expect(unfold('/home/jdoe/a/b.txt', '/home/jdoe/')).toEqual(['/home/jdoe/a'])
    expect(unfold('/etc/hosts', '/')).toEqual(['/etc'])
    expect(unfold('/home/jdoe/x.py', '/')).toEqual(['/home', '/home/jdoe'])
  })
  it('nothing for a file outside the tree, or the tree itself', () => {
    expect(unfold('/scratch/jdoe/out.log', '/home/jdoe')).toBe(null)
    expect(unfold('/home/jdoe2/x.py', '/home/jdoe')).toBe(null)
    expect(unfold('/home/jdoe', '/home/jdoe')).toBe(null)
    expect(unfold('/home/jdoe/x.py', '')).toBe(null)
  })
  it("keeps the tree's folder when the file is in it", () => {
    expect(followRoot('/home/jdoe/projects/x/run.slurm', '/home/jdoe/projects', ['/home/jdoe'])).toBe('/home/jdoe/projects')
  })
  it('moves to the closest folder you know that holds it, else to its own folder', () => {
    const known = ['/home/jdoe', '/home/jdoe/projects/climate-model', '']
    expect(followRoot('/home/jdoe/projects/climate-model/src/model.py', '/scratch/jdoe', known))
      .toBe('/home/jdoe/projects/climate-model')
    expect(followRoot('/home/jdoe/paper_draft.pdf', '/scratch/jdoe', known)).toBe('/home/jdoe')
    expect(followRoot('/scratch/jdoe/run1/slurm-1.out', '/home/jdoe', known)).toBe('/scratch/jdoe/run1')
    expect(followRoot('/home/jdoe/paper_draft.pdf', '', [])).toBe('/home/jdoe')
  })
  it('Code moves the tree; the tree unfolds, scrolls to the file and highlights it', () => {
    expect(code).toContain('moveRoot(followRoot(file.path, root, known))')
    expect(code).toContain('rememberFolder(cluster, path, false)')
    expect(tree).toContain('const dirs = path ? unfold(path, root) : null')
    expect(tree).toContain("row.scrollIntoView({ block: 'nearest' })")
    expect(tree).toContain("current === path ? 'bg-selected font-semibold'")
  })
})

describe('PDFs and pictures open on the Code page', () => {
  it('from the tree, not sent to Files, and not dimmed', () => {
    for (const n of ['paper_draft.pdf', 'loss_curve.png', 'fig.JPG', 'train.py', 'run.slurm', 'Makefile'])
      expect(opens(f(n))).toBe(true)
    for (const n of ['results.tar.gz', 'big_output.h5']) expect(opens(f(n))).toBe(false)
    expect(tree).toContain("${!folder && !opens(e) ? 'text-dim' : ''}")
  })
})

describe("the tree's toolbar", () => {
  it('has Upload, New folder, Refresh and a hidden files eye that says when it is on', () => {
    for (const l of ['label="Upload files here"', 'label="New folder"', 'label="Refresh"', 'aria-label="Show hidden files"'])
      expect(bar).toContain(l)
    expect(bar).toContain('aria-pressed={hidden}')
    expect(bar).toContain('{hidden ? <Eye size={16} /> : <EyeOff size={16} />}')
    expect(tree).toContain('aria-label="Up one level"')
  })
})

describe("the tree's right-click menu", () => {
  const acts = () => Object.fromEntries(['open', 'browse', 'root', 'copyPath', 'download', 'rename', 'zip', 'copy',
    'move', 'delete', 'newFolder', 'upload', 'paste'].map((k) => [k, vi.fn()])) as unknown as TreeActions
  const labels = (m: ReturnType<typeof treeMenu>) => m.filter((s) => s.length).map((s) => s.map((i) => i.label))
  const shared = [['Copy path'], ['Download', 'Rename…', 'Make a zip', 'Copy, then paste on any cluster',
    'Move, then paste in another folder'], ['Delete…']]

  it('on a file: Open, then the Files page menu without Edit in Code', () => {
    expect(labels(treeMenu('/home/jdoe/train.py', f('train.py'), false, acts()))).toEqual([['Open'], ...shared])
  })
  it('on a page: Open in browser too', () => {
    expect(labels(treeMenu('/home/jdoe/site/index.html', f('index.html'), false, acts()))[0])
      .toEqual(['Open', 'Open in browser'])
  })
  it('on an archive: Extract here', () => {
    expect(labels(treeMenu('/home/jdoe/results.tar.gz', f('results.tar.gz'), false, acts())).flat())
      .toContain('Extract here')
  })
  it("on a folder: make it the tree's, add to it, and Paste once something is put aside", () => {
    const m = labels(treeMenu('/home/jdoe/data', d('data'), true, acts()))
    expect(m).toEqual([["Open as the tree's folder"], ['New folder…', 'Upload files here…', 'Paste here'], ...shared])
    expect(labels(treeMenu('/home/jdoe/data', d('data'), false, acts()))[1]).toEqual(['New folder…', 'Upload files here…'])
  })
  it("on empty space: the tree's folder", () => {
    expect(labels(treeMenu('/home/jdoe', null, false, acts()))).toEqual([['New folder…', 'Upload files here…'],
      ['Copy path']])
  })
  it('each item does its own thing', () => {
    const a = acts()
    const m = treeMenu('/home/jdoe/data', d('data'), true, a).flat()
    const click = (l: string) => m.find((i) => i.label === l)!.onClick()
    click("Open as the tree's folder"); click('Delete…'); click('Paste here'); click('Download')
    expect(a.root).toHaveBeenCalledOnce()
    expect(a.delete).toHaveBeenCalledOnce()
    expect(a.paste).toHaveBeenCalledOnce()
    expect(a.download).toHaveBeenCalledOnce()
    expect(m.find((i) => i.label === 'Delete…')?.danger).toBe(true)
  })
})

// 2026-11-29, owner: download the open file with its own name, and see an .html file in the browser from Code.
import { describe, expect, it, vi } from 'vitest'

import code from '../../../pages/Code.tsx?raw'
import bar from './FileBar.tsx?raw'
import { fileMenu, isPage } from './here'
import tree from './Tree.tsx?raw'
import pane from './TreePane.tsx?raw'
import hook from './useHere.ts?raw'

describe('a page the browser shows', () => {
  it('is .html or .htm, in any case', () => {
    expect(isPage('/project/lab/jdoe/survey/report.html')).toBe(true)
    expect(isPage('/home/jdoe/site/about.HTM')).toBe(true)
  })
  it('not a look-alike', () => {
    for (const p of ['/home/jdoe/report.md', '/home/jdoe/a.html.bak', '/home/jdoe/my.htmlx', '/home/jdoe/html'])
      expect(isPage(p)).toBe(false)
  })
})

describe("the tree's right-click menu on a file", () => {
  it('a page: Open in browser, then Download', () => {
    const a = { browse: vi.fn(), download: vi.fn() }
    const menu = fileMenu('/project/lab/jdoe/survey/report.html', a)
    expect(menu.map((s) => s.map((i) => i.label))).toEqual([['Open in browser'], ['Download to this computer']])
    menu[0][0].onClick()
    menu[1][0].onClick()
    expect(a.browse).toHaveBeenCalledOnce()
    expect(a.download).toHaveBeenCalledOnce()
  })
  it('any other file: only Download', () => {
    const menu = fileMenu('/home/jdoe/run.sbatch', { browse: () => {}, download: () => {} })
    expect(menu.flat().map((i) => i.label)).toEqual(['Download to this computer'])
  })
  it('opens on right-click of a file, not a folder', () => {
    expect(tree).toContain('onContextMenu={folder || !onBrowse || !onDownload ? undefined')
    expect(tree).toContain('fileMenu(menu.path, { browse: () => onBrowse(menu.path), download: () => onDownload(menu.path)')
    expect(pane).toContain('onBrowse={onBrowse} onDownload={onDownload}')
  })
})

describe('the bar over the open file', () => {
  it('has Open in browser for a page, and Download for any file', () => {
    expect(bar).toMatch(/\{isPage\(file\.path\) && \(\s*<Button size="sm" kind="ghost" onClick=\{onBrowse\}/)
    expect(bar).toContain('<IconButton icon={Download} label="Download to this computer" small onClick={onDownload} />')
  })
  it('Code wires both, and saves unsaved edits first so what comes is what you see', () => {
    expect(code).toContain("onBrowse={() => void toHere('browse', file.cluster, file.path)}")
    expect(code).toContain("onDownload={() => void toHere('download', file.cluster, file.path)}")
    expect(code).toContain("onBrowse={(p) => void toHere('browse', cluster, p)}")
    expect(code).toContain('isDirty(file) && !(await save())) return')
  })
})

describe('to this computer', () => {
  it('Download keeps the file its own name in Downloads/HPC Hub/<cluster>, with Show in folder', () => {
    expect(hook).toContain("call<{ id: string; path: string }>('files.download',")
    expect(hook).toContain('{ cluster, remote_path: path, local_dir: await openFolder(cluster) })')
    expect(hook).not.toContain('name:')
    expect(hook).toContain("label: 'Show in folder'")
    expect(hook).toContain("call('files.show_here', { path })")
  })
  it('Open in browser brings the page and its files, then opens it with the default browser', () => {
    expect(hook).toContain("call<string>('terminals.page', { cluster, path })")
    expect(hook).toContain('if (inTauri) await openHere(here)')
  })
})

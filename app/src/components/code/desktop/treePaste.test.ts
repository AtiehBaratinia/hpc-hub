import { describe, expect, it } from 'vitest'

import { isPasteKey, pasteDir, typing } from './treeDrop'
import tree from './Tree.tsx?raw'
import lib from '../../../../src-tauri/src/lib.rs?raw'
import rust from '../../../../src-tauri/src/clipboard_files.rs?raw'

const key = (k: string, o: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) =>
  ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o })
const parent = (p: string) => p.slice(0, p.lastIndexOf('/')) || '/'

// 2026-12-08 owner: "I copy a file from my laptop, when I paste it should be pasted in code section"
describe('pasting copied files on the Code tree', () => {
  it('Ctrl+V, or Cmd+V on a Mac', () => {
    expect(isPasteKey(key('v', { ctrlKey: true }), false)).toBe(true)
    expect(isPasteKey(key('V', { ctrlKey: true }), false)).toBe(true)  // Caps Lock
    expect(isPasteKey(key('v', { metaKey: true }), true)).toBe(true)
    expect(isPasteKey(key('v', { metaKey: true }), false)).toBe(false)
    expect(isPasteKey(key('v', { ctrlKey: true }), true)).toBe(false)
    expect(isPasteKey(key('v', { ctrlKey: true, shiftKey: true }), false)).toBe(false)
    expect(isPasteKey(key('c', { ctrlKey: true }), false)).toBe(false)
  })
  it("goes into the chosen folder, the chosen file's folder, or the open folder", () => {
    expect(pasteDir({ path: '/home/jdoe/thesis/data', folder: true }, '/home/jdoe/thesis', parent)).toBe('/home/jdoe/thesis/data')
    expect(pasteDir({ path: '/home/jdoe/thesis/run.slurm', folder: false }, '/home/jdoe/thesis', parent)).toBe('/home/jdoe/thesis')
    expect(pasteDir(null, '/home/jdoe/thesis', parent)).toBe('/home/jdoe/thesis')
  })
  // 2026-12-08 owner: "I ctrl v nothing happend": no row was chosen, so the tree never had the key
  it('works with no row chosen, but not where you type', () => {
    expect(tree).toContain("window.addEventListener('keydown', onKeyDown)")
    expect(tree).toContain('typing(ev.target)')
    // an element whose nearest match of the selector is one of `inside` (what it sits in, itself first)
    const el = (...inside: string[]) => ({ closest: (sel: string) =>
      inside.some((p) => sel.split(', ').includes(p)) ? {} : null })
    expect(typing(el('[contenteditable="true"]', '.cm-editor') as unknown as EventTarget)).toBe(true)  // the editor
    expect(typing(el('input') as unknown as EventTarget)).toBe(true)
    expect(typing(el('textarea') as unknown as EventTarget)).toBe(true)  // a terminal's input
    expect(typing(el('button', '[role="dialog"]') as unknown as EventTarget)).toBe(true)
    expect(typing(el('[data-row]') as unknown as EventTarget)).toBe(false)  // a row of the tree
    expect(typing(el('body') as unknown as EventTarget)).toBe(false)
    expect(typing(null)).toBe(false)
  })
  it('the tree reads the copied files and uploads them as a drop would', () => {
    expect(tree).toContain("invoke<string[]>('clipboard_files')")
    expect(tree).toContain('drop.current.upload(paths, dir)')
    expect(tree).toContain('isPasteKey(ev, isMac)')
    expect(lib).toContain('clipboard_files::clipboard_files,')
    expect(rust).toContain('.file_list()')
    expect(rust).toContain('ContentNotAvailable) => Ok(Vec::new())')  // text or nothing copied: not an error
  })
})

import { describe, expect, it } from 'vitest'

import { isPasteKey, pasteDir } from './treeDrop'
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
  it('the tree reads the copied files and uploads them as a drop would', () => {
    expect(tree).toContain("invoke<string[]>('clipboard_files')")
    expect(tree).toContain('drop.current.upload(paths, dir)')
    expect(tree).toContain('isPasteKey(ev, isMac)')
    expect(lib).toContain('clipboard_files::clipboard_files,')
    expect(rust).toContain('.file_list()')
    expect(rust).toContain('ContentNotAvailable) => Ok(Vec::new())')  // text or nothing copied: not an error
  })
})

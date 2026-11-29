// 2026-11-29 report: saving a cluster file from Code gave "HPC Hub.html", the app's own page, not the file.
import { describe, expect, it, vi } from 'vitest'

import projectKeys from '../latex/useProjectKeys.ts?raw'
import main from '../../main.tsx?raw'
import pageKeys from '../code/desktop/usePageKeys.ts?raw'
import { nativeMenu, pageKey } from './pageGuard'

vi.mock('./platform', () => ({ isMac: false }))

const key = (k: string, more: { code?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {}) =>
  ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...more })
const ctrl = (k: string, code?: string) => key(k, { ctrlKey: true, code })
const at = (inside: string[]) => ({ closest: (q: string) => inside.some((s) => q.includes(s)) ? {} : null })

describe("the web view's page keys never reach it", () => {
  it('Ctrl+S, Ctrl+Shift+S, print, open, view source and downloads on Windows and Linux', () => {
    for (const k of ['s', 'S', 'p', 'o', 'u', 'j']) expect(pageKey(ctrl(k), false)).toBe(true)
  })
  it('Cmd on macOS, where Ctrl is for moving in text', () => {
    expect(pageKey(key('s', { metaKey: true }), true)).toBe(true)
    expect(pageKey(key('p', { ctrlKey: true }), true)).toBe(false)
    expect(pageKey(key('s', { metaKey: true }), false)).toBe(false)
  })
  it('by the key too: Ctrl+S with a Persian layout types س', () => {
    expect(pageKey(ctrl('س', 'KeyS'), false)).toBe(true)
    expect(pageKey(ctrl('ح', 'KeyP'), false)).toBe(true)
  })
  it('leaves copy, paste, find, AltGr and plain typing alone', () => {
    for (const k of ['c', 'v', 'x', 'z', 'a', 'f', 'Enter', ',']) expect(pageKey(ctrl(k), false)).toBe(false)
    expect(pageKey(key('s', { ctrlKey: true, altKey: true }), false)).toBe(false)
    expect(pageKey(key('s'), false)).toBe(false)
  })
})

describe("the web view's right-click menu (Save as, Print) is gone", () => {
  it('on a file in the tree, a button or the page', () => {
    expect(nativeMenu(at([]), '')).toBe(false)
    expect(nativeMenu(null, '')).toBe(false)
    expect(nativeMenu(at([]), '   ')).toBe(false)
  })
  it('kept in a text box or the editor (cut, copy, paste) and on picked text (copy)', () => {
    expect(nativeMenu(at(['input']), '')).toBe(true)
    expect(nativeMenu(at(['textarea']), '')).toBe(true)
    expect(nativeMenu(at(['[contenteditable]']), '')).toBe(true)
    expect(nativeMenu(at([]), 'job 123 on n0042')).toBe(true)
  })
})

describe('wiring', () => {
  it('main.tsx installs it once at start', () => {
    expect(main).toContain("import { installPageGuard } from './components/app/pageGuard'")
    expect(main).toContain('installPageGuard()')
  })
  it("the app's own Ctrl+S runs first: its handlers are on document, the guard on window", () => {
    for (const src of [pageKeys, projectKeys]) {
      expect(src).toContain("document.addEventListener('keydown', key)")
      expect(src).not.toContain("window.addEventListener('keydown'")
    }
  })
})

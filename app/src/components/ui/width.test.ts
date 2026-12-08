import { describe, expect, it } from 'vitest'

import pane from '../code/desktop/TreePane.tsx?raw'
import sidebar from '../Sidebar.tsx?raw'
import { clampWidth, CODE_FILES, keyStep, saveWidth, savedWidth, SIDEBAR } from './width'
import edge from './ResizeEdge.tsx?raw'

const store = (v: string | null) => ({ getItem: () => v })

// 2026-12-08 owner: the Code page's file panel, then the sidebar, should be resizable
describe('a side panel width', () => {
  it('starts at the usual width and remembers a dragged one', () => {
    expect(savedWidth(CODE_FILES, 1300, store(null))).toBe(260)
    expect(savedWidth(SIDEBAR, 1300, store(null))).toBe(220)
    expect(savedWidth(CODE_FILES, 1300, store('420'))).toBe(420)
    expect(savedWidth(CODE_FILES, 1300, store('junk'))).toBe(260)
    const kept: Record<string, string> = {}
    saveWidth(SIDEBAR, 333, { setItem: (k, v) => { kept[k] = v } })
    expect(kept).toEqual({ [SIDEBAR.key]: '333' })
    expect(SIDEBAR.key).not.toBe(CODE_FILES.key)
  })
  it('stays between the minimum and its share of the window', () => {
    expect(clampWidth(CODE_FILES, 50, 1300)).toBe(180)
    expect(clampWidth(CODE_FILES, 5000, 1300)).toBe(780)
    expect(clampWidth(SIDEBAR, 5000, 1300)).toBe(455)
    expect(clampWidth(SIDEBAR, 50, 1300)).toBe(170)
    expect(clampWidth(CODE_FILES, 300.4, 1300)).toBe(300)
    expect(clampWidth(CODE_FILES, 400, 250)).toBe(180)  // a tiny window still gets the minimum
    expect(savedWidth(CODE_FILES, 800, store('700'))).toBe(480)  // a width saved on a big screen fits a small one
  })
  it('arrow keys move it', () => {
    expect(keyStep('ArrowRight', false)).toBe(16)
    expect(keyStep('ArrowLeft', true)).toBe(-64)
    expect(keyStep('Enter', false)).toBe(0)
  })
  it('the edge drags, double-clicks back, and takes arrow keys', () => {
    expect(edge).toContain('role="separator"')
    expect(edge).toContain('cursor-col-resize')
    expect(edge).toContain('onDoubleClick={() => set(panel.usual)}')
    expect(edge).toContain('onKeyDown')
  })
  it('the Code files and the sidebar use it, with no fixed width', () => {
    expect(pane).not.toContain('w-[260px]')
    expect(pane).toContain('useWidth(CODE_FILES)')
    expect(sidebar).not.toContain('w-[220px]')
    expect(sidebar).toContain('useWidth(SIDEBAR)')
  })
})

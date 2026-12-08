import { describe, expect, it } from 'vitest'

import { clampWidth, keyStep, saveWidth, savedWidth, TREE_MIN, TREE_WIDTH } from './treeWidth'
import pane from './TreePane.tsx?raw'

const store = (v: string | null) => ({ getItem: () => v })

// 2026-12-08 owner: the Code page's file panel should be resizable
describe('the file panel width', () => {
  it('starts at the old width and remembers a dragged one', () => {
    expect(savedWidth(1300, store(null))).toBe(TREE_WIDTH)
    expect(savedWidth(1300, store('420'))).toBe(420)
    expect(savedWidth(1300, store('junk'))).toBe(TREE_WIDTH)
    const kept: Record<string, string> = {}
    saveWidth(333, { setItem: (k, v) => { kept[k] = v } })
    expect(Object.values(kept)).toEqual(['333'])
  })
  it('stays between the minimum and 60% of the window', () => {
    expect(clampWidth(50, 1300)).toBe(TREE_MIN)
    expect(clampWidth(5000, 1300)).toBe(780)
    expect(clampWidth(300.4, 1300)).toBe(300)
    expect(clampWidth(400, 250)).toBe(TREE_MIN)  // a tiny window still gets the minimum
    expect(savedWidth(800, store('700'))).toBe(480)  // a width saved on a big screen fits a small one
  })
  it('arrow keys move it', () => {
    expect(keyStep('ArrowRight', false)).toBe(16)
    expect(keyStep('ArrowLeft', true)).toBe(-64)
    expect(keyStep('Enter', false)).toBe(0)
  })
  it('the panel has a draggable edge, and no fixed width', () => {
    expect(pane).not.toContain('w-[260px]')
    expect(pane).toContain('role="separator"')
    expect(pane).toContain('cursor-col-resize')
    expect(pane).toContain('onDoubleClick')
  })
})

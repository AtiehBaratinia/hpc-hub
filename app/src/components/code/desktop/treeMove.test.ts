import { describe, expect, it } from 'vitest'

import { canMove, dragged, farEnough } from './treeMove'
import tree from './Tree.tsx?raw'
import menu from './useTreeMenu.tsx?raw'

const parent = (p: string) => p.slice(0, p.lastIndexOf('/')) || '/'
const R = '/home/jdoe/k-clique'

// 2026-12-08 owner: "when I hold a file, I should be able to move it"
describe('dragging rows of the Code tree onto a folder', () => {
  it('a small wobble is still a click', () => {
    expect(farEnough({ x: 10, y: 10 }, { x: 14, y: 13 })).toBe(false)
    expect(farEnough({ x: 10, y: 10 }, { x: 10, y: 17 })).toBe(true)
  })
  it('moves only where it means something', () => {
    expect(canMove([`${R}/report.pdf`], `${R}/papers`, parent)).toBe(true)
    expect(canMove([`${R}/report.pdf`], R, parent)).toBe(false)  // already there
    expect(canMove([`${R}/papers`], `${R}/papers`, parent)).toBe(false)  // onto itself
    expect(canMove([`${R}/papers`], `${R}/papers/old`, parent)).toBe(false)  // into itself
    expect(canMove([`${R}/papers`], `${R}/papers2`, parent)).toBe(true)  // a name that only starts the same
    expect(canMove([`${R}/a.txt`, `${R}/src/b.txt`], `${R}/src`, parent)).toBe(true)  // one of them still moves
    expect(canMove([`${R}/a.txt`], null, parent)).toBe(false)  // let go outside the tree
    expect(canMove([], `${R}/src`, parent)).toBe(false)
  })
  it('drags the picked rows when the press is on one of them', () => {
    expect(dragged(`${R}/a`, [`${R}/a`, `${R}/b`])).toEqual([`${R}/a`, `${R}/b`])
    expect(dragged(`${R}/c`, [`${R}/a`, `${R}/b`])).toEqual([`${R}/c`])
    expect(dragged(`${R}/c`, undefined)).toEqual([`${R}/c`])
  })
  it('the tree uses pointer events and the menu\'s move', () => {
    expect(tree).toContain('onPointerDown={(ev) => press(ev, path)}')
    expect(tree).toContain('menu.moveInto(')
    expect(tree).not.toContain('draggable')
    expect(tree).toContain("t(moving ? 'code.tree.moveInto' : 'code.tree.dropInto'")  // not "upload" while moving
    expect(menu).toMatch(/return \{[^}]*moveInto/)
  })
})

// 2026-12-08 owner: "it is working but super laggy and slow", and the moved PDF's tab said it was gone
describe('a drag that keeps up, and tabs that follow', () => {
  it('moves the label through its ref, once a frame, and lights a folder only when it changes', () => {
    expect(tree).toContain('requestAnimationFrame(show)')
    expect(tree).toContain('ghost.current.style.transform')
    expect(tree).toContain('if (lit !== last)')
    expect(tree).not.toContain('setMoving({ x:')  // no redraw of the tree on each move
  })
  it('open tabs follow the move', () => {
    expect(menu).toContain('movedFiles(cluster, p,')
  })
})

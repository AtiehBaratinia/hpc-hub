import { describe, expect, it } from 'vitest'

import { park } from './park'
import view from './TerminalView.tsx?raw'

describe('a terminal that is not on screen is parked, so xterm does not draw its output', () => {
  it('parked, it is moved a full window and more to the left, out of sight; back, it is where it was', () => {
    const el = { style: { transform: '' } }
    park(el, true)
    expect(el.style.transform).toBe('translateX(-200vw)')
    park(el, false)
    expect(el.style.transform).toBe('')
  })

  it('a tab is parked while another tab is shown or its chat covers it, before the page is painted', () => {
    expect(view).toContain('useLayoutEffect(() => park(tab.el, !shown || chat), [shown, tab, chat])')
  })

  it('only the terminal moves: the tab around it keeps its place and size, so fitting it works as before', () => {
    expect(view).not.toMatch(/park\((?!tab\.el)/)
    expect(view).toContain("className={`absolute inset-0 flex flex-col ${shown ? '' : 'invisible'}`}")
  })
})

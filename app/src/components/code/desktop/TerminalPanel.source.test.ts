// The Code page's terminal panel shows only terminals: never Claude's chat, nor the Chat | Terminal switch
// (2026-11-22, owner: "in the code you should only show the terminal").
import { describe, expect, it } from 'vitest'

import { t } from '../../../i18n'
import view from '../../terminals/TerminalView.tsx?raw'
import terminals from '../../../pages/Terminals.tsx?raw'
import panel from './TerminalPanel.tsx?raw'

describe('terminals in the Code page are only terminals', () => {
  it('the panel asks for the plain terminal', () => {
    expect(panel).toMatch(/<TerminalView key=\{x\.key\} tab=\{x\} shown=\{[^}]+\} plain \/>/)
  })
  it('a plain terminal is never taken for a Claude or ChatGPT chat: no switch, no chat', () => {
    expect(view).toContain("const agent = !plain && tab.cluster !== '' ? chatAgentOf(tab.session) : null")
    expect(view).toContain('const chat = chats && view === \'chat\'')
    expect(view).toMatch(/const toggle = chats && \(/)
  })
  it('the Terminals page keeps its Chat | Terminal switch', () => {
    expect(terminals).toMatch(/<TerminalView key=\{t\.key\} tab=\{t\} shown=\{t\.key === current\} rail \/>/)
  })
})

describe('the list of terminals on the right can be hidden (2026-11-22 owner)', () => {
  it('a button in the panel header hides and shows it', () => {
    expect(panel).toContain("label={list ? t('code.terminal.hideList') : t('code.terminal.showList')}")
    expect([t('code.terminal.hideList'), t('code.terminal.showList')])
      .toEqual(['Hide the list of terminals', 'Show the list of terminals'])
    expect(panel).toContain('onClick={() => showList(!list)}')
    expect(panel).toMatch(/\{list && items\.length > 0 && \(\s*<div role="tablist"/)
  })
  it('hidden, the note points to the ⌄ menu, which still switches terminals', () => {
    expect(panel).toContain("t('code.terminal.pickMenu')")
    expect(t('code.terminal.pickMenu')).toBe('Pick a terminal in the ⌄ menu, or start a new one with +.')
    expect(panel).toMatch(/<RunningMenu [^>]*onOpen=\{open\}/)
  })
})

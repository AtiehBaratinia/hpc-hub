// Cursor's tabs have a Chat view too (2026-11-29, the owner: the Chat view for Cursor tabs, like Claude tabs have).
// The server reads cursor-agent's transcript (hpc_hub/agents/chat_cursor.py); these are the app's parts.
import { describe, expect, it } from 'vitest'

import { chatAgentOf } from './agents'
import { items, needsTerminal, CURSOR_COMMANDS, type ChatEvent } from './model'
import view from './ChatView.tsx?raw'

describe("Cursor's chat", () => {
  it('Cursor tabs show Chat | Terminal, by their tmux names', () => {
    expect(chatAgentOf('hpchub-cursor-1700001-0ebb16f4')?.name).toBe('Cursor')
    expect(chatAgentOf('hpchub-cursor-123-142233')?.id).toBe('cursor')  // an old one: the view says it can't follow
    expect(chatAgentOf('hpchub-claude-1700001-0ebb16f4')?.id).toBe('claude')
  })

  it("has no Claude model, effort or mode switches, and says when it writes its chat", () => {
    const a = chatAgentOf('hpchub-cursor-1-0ebb16f4')!
    expect(a.controls).toBe(false)
    expect(a.commands).toBe(CURSOR_COMMANDS)
    expect(a.ready).toMatch(/first message/)
  })

  it('its own / menu: /clear follows the new chat, its menus go to the terminal', () => {
    expect(CURSOR_COMMANDS.find((c) => c.name === '/clear')?.newChat).toBe(true)
    expect(needsTerminal('/summarize', CURSOR_COMMANDS)).toBe(false)
    expect(needsTerminal('/model', CURSOR_COMMANDS)).toBe(true)
    expect(needsTerminal('/resume', CURSOR_COMMANDS)).toBe(true)
    expect(needsTerminal('/compact', CURSOR_COMMANDS)).toBe(true)  // Claude's: Cursor calls it /summarize
  })

  it('a tool call with the empty result the server gives (Cursor keeps none) is done, with nothing to open', () => {
    const events: ChatEvent[] = [
      { kind: 'user', id: '0-0', text: 'Why did k=80 fail?' },
      { kind: 'tool', id: '120-0', name: 'Read', input: { file_path: '/home/jdoe/survey/logs/run.out' } },
      { kind: 'result', id: '120-0-r', tool: '120-0', text: '', error: false },
      { kind: 'text', id: '260-0', text: 'It ran out of memory.' },
    ]
    const got = items(events, '/home/jdoe/survey')
    expect(got.map((i) => i.kind)).toEqual(['user', 'tool', 'text'])
    const read = got[1] as Extract<typeof got[number], { kind: 'tool' }>
    expect([read.verb, read.target, read.result]).toEqual(['Read', 'logs/run.out', ''])
    expect(view).toContain('const body = tool.diff || !!tool.result?.trim() || tool.detail')
  })
})

// 2026-11-30 report: a hook in Claude's setup (an authenticator lock) refused a message three times, and the chat
// showed only the text left in Claude's box. The refusal now shows in the chat, and the box note points at it.
import { describe, expect, it } from 'vitest'

import { en, fromWire } from '../../i18n'
import backend from '../../../../hpc_hub/agents/chat_view.py?raw'
import view from './ChatView.tsx?raw'
import { hookBlocked, HOOK_NOTE, isHookNote, items, type ChatEvent } from './model'

const refused: ChatEvent = { kind: 'note', id: 's1', text: `${HOOK_NOTE}\nLocked. Start your message with the code.` }

describe('a message a hook refused', () => {
  it('the note the backend writes is the one the view knows', () => {
    expect(backend).toContain('BLOCKED = "backend.chat.hookBlockedMessage"')
    expect(en.backend.chat.hookBlockedMessage).toBe(HOOK_NOTE)
  })
  it('is known by the backend\'s mark, whatever language its words came in', () => {
    const said = fromWire({ $t: 'backend.chat.hookWhy', en: `${HOOK_NOTE}\nLocked.`,
      v: { head: { $t: 'backend.chat.hookBlockedMessage', en: HOOK_NOTE }, why: 'Locked.' } })
    const translated = { text: 'Votre message n\'a pas été envoyé.\nLocked.' }  // as another language would say it
    expect(said).toBe(`${HOOK_NOTE}\nLocked.`)
    expect(isHookNote({ ...translated, hook: 'other' }) && !isHookNote(translated)).toBe(true)
    expect(hookBlocked([{ kind: 'note', id: 's', ...translated, hook: 'message' }])).toBe(true)
    expect(hookBlocked([{ kind: 'note', id: 's', ...translated, hook: 'other' }])).toBe(false)
    expect(isHookNote(items([{ kind: 'note', id: 's', ...translated, hook: 'message' }])[0] as { text: string })).toBe(true)
  })
  it('is known by its note, last in the chat', () => {
    expect(hookBlocked([{ kind: 'text', id: 'a', text: 'Done.' }, refused])).toBe(true)
    expect(hookBlocked([refused, { kind: 'text', id: 'b', text: 'Hi.' }])).toBe(false)  // it got through later
    expect(hookBlocked([{ kind: 'note', id: 'n', text: 'Stopped' }])).toBe(false)
    expect(isHookNote(refused) && isHookNote({ text: 'A hook in your Claude setup blocked Stop.' })).toBe(true)
    expect(isHookNote({ text: 'The conversation was compacted' })).toBe(false)
  })
  it('shows as a warning in the chat, not a small grey line, and the box note says why the text is back', () => {
    expect(view).toContain("if (it.kind === 'note' && isHookNote(it))")
    expect(view).toContain('role="alert"')
    expect(view).toContain('{hookBlocked(state.events)')
    expect(view).toContain("t('terminals.chat.view.hookRefused', { who })")
    expect(en.terminals.chat.view.hookRefused).toContain('A hook in your Claude setup refused this message')
  })
})

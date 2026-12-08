import { describe, expect, it, vi } from 'vitest'

import { chatClusters, chatTeller } from './chatTabs'

const tab = (cluster: string, session: string, ended = false) => ({ cluster, session, ended })

describe('the clusters with a chat open', () => {
  it('counts running Claude and ChatGPT tabs only, each cluster once', () => {
    expect(chatClusters([tab('yale', 'hpchub-claude-123-0ebb16f4'), tab('wulver', 'hpchub-codex-140503'),
      tab('wulver', 'hpchub-claude-0ebb16f4'), tab('sdsc', 'hpchub-term-1'),
      tab('delta', 'hpchub-claude-9-0ebb16f4', true)])).toEqual(['wulver', 'yale'])
  })
  it('are told to the backend only when they change', () => {
    const send = vi.fn()
    const tell = chatTeller(send)
    tell([tab('yale', 'hpchub-claude-123-0ebb16f4')])
    tell([tab('yale', 'hpchub-claude-123-0ebb16f4'), tab('yale', 'hpchub-term-1')])
    tell([])
    expect(send.mock.calls).toEqual([[['yale']], [[]]])
  })
})

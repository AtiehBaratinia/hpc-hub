// 2026-12-01: "I can't see the models" on ChatGPT's tab
import { describe, expect, it } from 'vitest'

import view from './ChatView.tsx?raw'

describe("ChatGPT's model in the chat", () => {
  it('shows the model and level in use, and opens its picker here', () => {
    expect(view).toContain("agent.id === 'codex'")
    expect(view).toContain("send('/model')")
    expect(view).toContain('if (screen?.using?.model) seenUsing.current = screen.using')  // kept while it works
    expect(view).toContain('shownUsing.model')
    expect(view).not.toContain("'Pick'")
  })
})

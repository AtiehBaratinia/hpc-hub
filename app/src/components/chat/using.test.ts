// 2026-12-01: the menus showed "Effort: As started" and no Fable; now they show what Claude's latest answer used
import { describe, expect, it } from 'vitest'

import { MODELS, modelFamily } from './model'
import { empty, merge } from './state'
import view from './ChatView.tsx?raw'

describe("the model and effort Claude uses", () => {
  it('offers Fable', () => expect(MODELS.map((m) => m.value)).toEqual(['fable', 'opus', 'sonnet', 'haiku']))

  it("reads the menu's model from Claude's ids", () => {
    expect(modelFamily('claude-opus-5-5')).toBe('opus')
    expect(modelFamily('fable')).toBe('fable')
    expect(modelFamily('claude-fable-5-2')).toBe('fable')
    expect(modelFamily('claude-haiku-5-5')).toBe('haiku')
    expect(modelFamily(undefined)).toBe('')
  })

  it('keeps the latest that a read said, across reads that say nothing', () => {
    let s = merge(empty(), { file: 'a', offset: 1, events: [], now: { model: 'claude-opus-5-5', effort: 'high' } })
    s = merge(s, { file: 'a', offset: 2, events: [] })
    expect(s.using).toEqual({ model: 'claude-opus-5-5', effort: 'high' })
    s = merge(s, { file: 'a', offset: 3, events: [], now: { effort: 'max' } })
    expect(s.using).toEqual({ model: 'claude-opus-5-5', effort: 'max' })
  })

  it("the menus show it, and what you pick until Claude's next answer", () => {
    expect(view).toContain('value={model || modelFamily(used.model)}')
    expect(view).toContain('value={effort || used.effort}')
    expect(view).not.toContain("'As started'")
  })
})

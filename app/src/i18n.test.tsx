import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { en, setLanguage, t, tn, tx } from './i18n'

type Tree = { [k: string]: string | Tree }

function texts(tree: Tree, at = ''): [string, string][] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [[at + k, v] as [string, string]]
    : texts(v, `${at}${k}.`)))
}
function plurals(tree: Tree, at = ''): [string, Tree][] {
  return Object.entries(tree).flatMap(([k, v]) => typeof v === 'string' ? []
    : 'one' in v || 'other' in v ? [[at + k, v] as [string, Tree]] : plurals(v, `${at}${k}.`))
}
const all = texts(en as unknown as Tree)

afterEach(() => setLanguage('en', en))

describe('the text helpers', () => {
  it('t gives the text and fills its slots', () => {
    expect(t('common.cancel')).toBe('Cancel')
    setLanguage('en', { ...en, common: { ...en.common, cancel: 'Stop {what}' } })
    expect(t('common.cancel', { what: 'it' })).toBe('Stop it')
    expect(t('common.cancel')).toBe('Stop {what}')  // a slot with no value stays as it is
  })
  it('a text another language lacks falls back to English', () => {
    setLanguage('xx', { common: {} })
    expect(t('common.save')).toBe('Save')
  })
  it('tn picks the form for the number', () => {
    setLanguage('en', { ...en, common: { ...en.common, files: { one: '{n} file', other: '{n} files' } } })
    // @ts-expect-error a made-up key, only in this test's text
    expect([tn('common.files', 1), tn('common.files', 3), tn('common.files', 1200)])
      .toEqual(['1 file', '3 files', '1,200 files'])
  })
  it('tx puts elements in the slots', () => {
    setLanguage('en', { ...en, common: { ...en.common, open: 'Kept in {path}.' } })
    expect(renderToStaticMarkup(<>{tx('common.open', { path: <code>~/.config/gh</code> })}</>))
      .toBe('Kept in <code>~/.config/gh</code>.')
  })
})

describe('the English text', () => {
  it('has text in it', () => {
    expect(all.length).toBeGreaterThan(10)
  })
  it.each(all)('%s follows the wording rules', (key, text) => {
    expect(text, key).not.toMatch(/[–—]/)  // no em or en dashes
    expect(text.trim(), key).toBe(text)
    expect(text, key).not.toMatch(/ {2}/)
    expect(text.length, key).toBeGreaterThan(0)
    expect(text.replace(/\{\w+\}/g, ''), key).not.toMatch(/[{}]/)  // slots are {name}
  })
  it('a text with a count has both forms, each with {n} or a plain word for one', () => {
    for (const [key, forms] of plurals(en as unknown as Tree)) {
      expect(Object.keys(forms).sort(), key).toEqual(['one', 'other'])
      expect(forms.other, key).toContain('{n}')
    }
  })
})

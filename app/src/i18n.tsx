// Every word people see in HPC Hub (the desktop app and the phone) comes from the English text in locales/, by key,
// so the wording is reviewed in one place and another language later means translating that text, not the code
// (2026-12-02, the owner: "right now is English only but we want to make our app easy to support different language").
//
// t('code.fileBar.save')                      a sentence or label
// t('files.deleted', { name })                {name} in the text is filled in
// tn('files.count', n)                        { "one": "{n} file", "other": "{n} files" }: picks by n
// tx('tools.ghKept', { path: <Mono>~/.config/gh</Mono> })   a slot that is a React element (a link, bold, code)
//
// Rules for the text: whole sentences with slots, never a sentence glued from pieces ("Deleted" + name + "."), since
// another language orders words differently. Keys are <area>.<component>.<what>, in camelCase.
import { Fragment, type ReactNode } from 'react'

import app from './locales/parts/app.json'
import clusters from './locales/parts/clusters.json'
import code from './locales/parts/code.json'
import common from './locales/parts/common.json'
import latex from './locales/parts/latex.json'
import phone from './locales/parts/phone.json'
import terminals from './locales/parts/terminals.json'

export const en = { common, app, clusters, code, latex, phone, terminals }

type Plural = { one: string; other: string }
type Paths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends Plural ? never : Paths<T[K], `${P}${K}.`>
}[keyof T & string]
type PluralPaths<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? never : T[K] extends Plural ? `${P}${K}`
    : PluralPaths<T[K], `${P}${K}.`>
}[keyof T & string]

/** A key of a text; a misspelled or missing one fails the build. */
export type TextKey = Paths<typeof en>
/** A key of a text with a "one" and an "other" form. */
export type CountKey = PluralPaths<typeof en>
type Vars = Record<string, string | number>

let messages: unknown = en
let language = 'en'
let plurals = new Intl.PluralRules(language)

/** Another language's text (same keys; a key it lacks falls back to English). For tests and, later, a setting. */
export function setLanguage(lang: string, text: unknown) {
  messages = text
  language = lang
  plurals = new Intl.PluralRules(lang)
}

function lookup(key: string, from: unknown = messages): string | undefined {
  let at: unknown = from
  for (const part of key.split('.')) {
    if (at === null || typeof at !== 'object') return undefined
    at = (at as Record<string, unknown>)[part]
  }
  return typeof at === 'string' ? at : undefined
}

const raw = (key: string) => lookup(key) ?? lookup(key, en) ?? key

function fill(text: string, vars?: Vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : text
}

/** The text for key, with {name} slots filled from vars. */
export function t(key: TextKey, vars?: Vars): string {
  return fill(raw(key), vars)
}

/** The text for key in the form n needs ("1 file", "3 files"); {n} is n, written for the language. */
export function tn(key: CountKey, n: number, vars?: Vars): string {
  const form = plurals.select(n) === 'one' ? 'one' : 'other'
  return fill(raw(`${key}.${form}`), { n: n.toLocaleString(language), ...vars })
}

/** The text for key with slots that are React elements (a link, <b>, a path in mono) or plain values. */
export function tx(key: TextKey, slots: Record<string, ReactNode>): ReactNode {
  const parts = raw(key).split(/(\{\w+\})/)
  return parts.map((p, i) => {
    const m = /^\{(\w+)\}$/.exec(p)
    return <Fragment key={i}>{m && m[1] in slots ? slots[m[1]] : p}</Fragment>
  })
}

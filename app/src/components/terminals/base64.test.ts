import { describe, expect, it } from 'vitest'

import { bytes, decoder } from './base64'

// What pty.ts did before: one call a byte, slow on big batches
const before = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))
const encode = (data: Uint8Array) => btoa(Array.from(data, (c) => String.fromCharCode(c)).join(''))

const every = Uint8Array.from({ length: 256 }, (_, i) => i)
const cut = new TextEncoder().encode('Claude ✻ Thinking… ⎿ 日本').slice(0, 13)  // ends inside a character
const big = Uint8Array.from({ length: 70_000 }, (_, i) => (i * 31 + 7) & 0xff)

describe('terminal output decoded from base64', () => {
  for (const [name, decode] of [
    ['without a native decoder', decoder(undefined)],
    ['with one', decoder((b) => before(b))],  // stands in for Uint8Array.fromBase64
    ['as used', bytes],
  ] as const) {
    it(`${name}: the same bytes as before, every value, a cut character, a big batch, nothing`, () => {
      for (const data of [every, cut, big, new Uint8Array()]) {
        const got = decode(encode(data))
        expect(got).toBeInstanceOf(Uint8Array)
        expect(got).toEqual(before(encode(data)))
        expect(got).toEqual(data)
      }
    })
  }

  it('a native decoder is called on Uint8Array, as it needs', () => {
    let self: unknown
    decoder(function (this: unknown) { self = this; return new Uint8Array() })('')
    expect(self).toBe(Uint8Array)
  })
})

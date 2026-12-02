import { describe, expect, it } from 'vitest'

import { betterPagePath, samePage } from './linkBanner'

describe('betterPagePath', () => {
  it('takes a full path over a relative one, whichever came first', () => {
    expect(betterPagePath('docs/r.html', '/scratch/jdoe/proj/docs/r.html')).toBe('/scratch/jdoe/proj/docs/r.html')
    expect(betterPagePath('/scratch/jdoe/proj/docs/r.html', 'docs/r.html')).toBe('/scratch/jdoe/proj/docs/r.html')
    expect(betterPagePath('r.html', '~/proj/r.html')).toBe('~/proj/r.html')
  })
  it('then the one that says more', () => {
    expect(betterPagePath('r.html', 'docs/r.html')).toBe('docs/r.html')
    expect(betterPagePath('docs/r.html', 'r.html')).toBe('docs/r.html')
  })
})

describe('samePage', () => {
  it('a relative path and the full one that ends in it are one page', () => {
    expect(samePage('docs/r.html', '/scratch/jdoe/proj/docs/r.html')).toBe(true)
    expect(samePage('./r.html', 'r.html')).toBe(true)
  })
  it('two folders with a page of the same name are two pages', () => {
    expect(samePage('a/index.html', 'b/index.html')).toBe(false)
    expect(samePage('/scratch/jdoe/a/index.html', '/home/jdoe/a/index.html')).toBe(false)
  })
})

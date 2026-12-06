import { describe, expect, it } from 'vitest'

import { mayHoldPicture, pictureIn, withPath } from './pasteImage'

const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' })
const file = (type: string, blob: Blob | null = png) => ({ kind: 'file', type, getAsFile: () => blob })
const text = { kind: 'string', type: 'text/plain', getAsFile: () => null }
const paste = (items: ReturnType<typeof file>[], words = '') => ({ items, getData: () => words })

describe('a picture pasted into the message box', () => {
  it('is found among what the paste carries', () => {
    expect(pictureIn(paste([file('image/png')]))).toBe(png)
    expect(pictureIn(paste([text, file('image/png')], 'a caption'))).toBe(png)
  })
  it('text, and files the agents take no picture from, paste as usual', () => {
    expect(pictureIn(paste([text], 'hello'))).toBeNull()
    expect(pictureIn(paste([file('application/pdf')]))).toBeNull()
    expect(pictureIn(paste([]))).toBeNull()
  })
  it("only an empty paste asks the system's clipboard for one", () => {
    expect(mayHoldPicture(paste([]))).toBe(true)
    expect(mayHoldPicture(paste([text], 'hello'))).toBe(false)
    expect(mayHoldPicture(paste([file('application/pdf')]))).toBe(false)
  })
})

describe("the picture's path in your message", () => {
  const path = '/home/jdoe/.hpc-hub/pastes/paste-20260101-120000-ab12cd.png'
  it('goes into an empty box, ready for your words', () => {
    expect(withPath('', path)).toEqual({ text: `${path} `, caret: path.length + 1 })
  })
  it('goes where the cursor is, set off by spaces', () => {
    expect(withPath('why is this red?', path).text).toBe(`why is this red? ${path} `)
    expect(withPath('look at and fix', path, 7, 7)).toEqual({ text: `look at ${path} and fix`, caret: 8 + path.length })
    expect(withPath('look at\n', path).text).toBe(`look at\n${path} `)
  })
  it('takes the place of what is selected', () => {
    expect(withPath('see HERE now', path, 4, 8).text).toBe(`see ${path} now`)
    expect(withPath('see HERE now', path, 8, 4).text).toBe(`see ${path} now`)
  })
  it('a cursor past the end is the end', () => {
    expect(withPath('hi', path, 99, 99).text).toBe(`hi ${path} `)
  })
})

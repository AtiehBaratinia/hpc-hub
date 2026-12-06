import { describe, expect, it } from 'vitest'

import { mayHoldPicture, pictureIn, splitPictures, withPictures } from './pasteImage'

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

describe('a message with pictures', () => {
  const a = '/home/jdoe/.hpc-hub/pastes/paste-20260101-090000-a1b2c3.png'
  const b = '/home/jdoe/.hpc-hub/pastes/paste-20261206-025001-x9Yt2a.jpg'
  it('goes to the agent as your words, then each picture', () => {
    expect(withPictures('why is this red? ', [a, b])).toBe(`why is this red? ${a} ${b}`)
    expect(withPictures('plain', [])).toBe('plain')
  })
  it('shows as your words and the pictures, never their paths', () => {
    expect(splitPictures(withPictures('why is this red?', [a, b]))).toEqual({ words: 'why is this red?', paths: [a, b] })
    expect(splitPictures(`look at ${a} and fix it`)).toEqual({ words: 'look at and fix it', paths: [a] })
    expect(splitPictures(`line one\n${a}`)).toEqual({ words: 'line one', paths: [a] })
  })
  it('another path you wrote stays in your words', () => {
    const own = 'open /home/jdoe/plots/fig1.png and /home/jdoe/.hpc-hub/pastes/notes.txt'
    expect(splitPictures(own)).toEqual({ words: own, paths: [] })
    expect(splitPictures('see ~/paste-1.png')).toEqual({ words: 'see ~/paste-1.png', paths: [] })
  })
})

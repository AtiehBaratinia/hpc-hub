// The pure parts of a picture pasted into the chat's message box (ChatView.tsx sends it up), as in the Terminal tab
// (terminals/pasteImage.ts): the agent runs on the cluster and can't see this computer's clipboard, so the picture
// goes into a file there (~/.hpc-hub/pastes, only you can read it) and its path into your message, which the agent
// opens as an image.
import { imageIn } from '../terminals/imageData'

type Item = { kind: string; type: string; getAsFile: () => Blob | null }
type Pasted = { items: ArrayLike<Item>; getData: (kind: string) => string }

/** The picture a paste carries: null when it has none (text pastes as usual). */
export function pictureIn(data: Pasted): Blob | null {
  const files = Array.from(data.items).filter((i) => i.kind === 'file')
  const at = imageIn(files)
  return at >= 0 ? files[at].getAsFile() : null
}

/** Some webviews give a paste no picture: when it brings no text either, the system's clipboard may hold one. */
export const mayHoldPicture = (data: Pasted) => !data.getData('text/plain') && !Array.from(data.items).some((i) => i.kind === 'file')

/** The message with the picture's path where the cursor is (in place of what is selected), set off by spaces, and
 * where the cursor goes: after it. */
export function withPath(draft: string, path: string, start = draft.length, end = start): { text: string; caret: number } {
  const from = Math.max(0, Math.min(start, end, draft.length))
  const to = Math.max(from, Math.min(Math.max(start, end), draft.length))
  const before = draft.slice(0, from)
  const after = draft.slice(to)
  const lead = before && !/\s$/.test(before) ? ' ' : ''
  const put = `${lead}${path}${/^\s/.test(after) ? '' : ' '}`
  return { text: before + put + after, caret: before.length + put.length }
}

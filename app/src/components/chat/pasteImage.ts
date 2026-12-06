// The pure parts of a picture pasted into the chat's message box (ChatView.tsx sends it up), as in the Terminal tab
// (terminals/pasteImage.ts): the agent runs on the cluster and can't see this computer's clipboard, so the picture
// goes into a file there (~/.hpc-hub/pastes, only you can read it). The box shows it as a picture above your words
// (pictures.tsx), and its path goes with your message, which the agent opens as an image.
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

/** A picture pasted here, as the agent gets it: a file in ~/.hpc-hub/pastes on the cluster (terminals.paste_image).
 *  Only these are shown as pictures in your messages, never another path you wrote. */
const PASTED = /(?:^|\s)(\S*\/\.hpc-hub\/pastes\/paste-[\w-]+\.(?:png|jpe?g|gif|webp))(?=\s|$)/gi

/** Your message as it is shown: your words, and the pictures you pasted (their paths taken out of the words). */
export function splitPictures(text: string): { words: string; paths: string[] } {
  const paths: string[] = []
  const words = text.replace(PASTED, (_all, path: string) => { paths.push(path); return '' })
  return paths.length ? { words: words.replace(/[ \t]{2,}/g, ' ').trim(), paths } : { words: text, paths }
}

/** What goes to the agent: your words, then each picture's path. One message: Claude Code keeps a path inside your
 *  words as text and opens the file itself (a path pasted on its own it makes an attachment), and Codex does the
 *  same, so both see the pictures and your words stay as you wrote them. */
export const withPictures = (words: string, paths: string[]) => [words.trim(), ...paths].filter(Boolean).join(' ')

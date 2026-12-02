// The Chat view's right-click menu (2026-12-01: the web view's own menu offered "Copy Link Location" on a file path,
// which copied the page's own address, not the path).
import type { MenuItem } from '../files/ContextMenu'
import type { Spot } from './paths'

type Acts = { copy: (text: string) => void; open: (spot: Spot) => void; link: (url: string) => void }

/** What a right-click offers: on a file path, copy or open it; on a link, copy or open it; with text selected, copy
 *  that. Nothing (the page's own menu stays away too): an empty list. */
export function chatMenu(spot: Spot | null, url: string, picked: string, a: Acts): MenuItem[][] {
  const out: MenuItem[][] = []
  if (picked.trim()) out.push([{ label: 'Copy', onClick: () => a.copy(picked) }])
  if (spot) out.push([{ label: 'Copy path', onClick: () => a.copy(spot.path) },
    { label: 'Open in Code', onClick: () => a.open(spot) }])
  else if (url) out.push([{ label: 'Copy link', onClick: () => a.copy(url) }, { label: 'Open link', onClick: () => a.link(url) }])
  return out
}

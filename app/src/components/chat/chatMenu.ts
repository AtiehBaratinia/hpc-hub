// The Chat view's right-click menu (2026-12-01: the web view's own menu offered "Copy Link Location" on a file path,
// which copied the page's own address, not the path).
import { t } from '../../i18n'
import type { MenuItem } from '../files/ContextMenu'
import type { Spot } from './paths'

type Acts = { copy: (text: string) => void; open: (spot: Spot) => void; link: (url: string) => void
  inProfile?: (url: string) => void }

/** What a right-click offers: on a file path, copy or open it; on a link, copy or open it, and open it in another
 *  Chrome profile when inProfile is given (Settings > Advanced > Links: Choose a Chrome profile for links is on); with
 *  text selected, copy that. Nothing (the page's own menu stays away too): an empty list. */
export function chatMenu(spot: Spot | null, url: string, picked: string, a: Acts): MenuItem[][] {
  const out: MenuItem[][] = []
  if (picked.trim()) out.push([{ label: t('common.copy'), onClick: () => a.copy(picked) }])
  if (spot) out.push([{ label: t('terminals.chat.menu.copyPath'), onClick: () => a.copy(spot.path) },
    { label: t('terminals.chat.menu.openInCode'), onClick: () => a.open(spot) }])
  else if (url) {
    const inProfile = a.inProfile
    out.push([{ label: t('terminals.chat.menu.copyLink'), onClick: () => a.copy(url) },
      { label: t('terminals.chat.menu.openLink'), onClick: () => a.link(url) },
      ...inProfile ? [{ label: t('app.links.openInProfile'), onClick: () => inProfile(url) }] : []])
  }
  return out
}

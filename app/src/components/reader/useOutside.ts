import { useEffect, useRef } from 'react'

import { t } from '../../i18n'

/** Closes a popover on a click outside it (but not on the buttons that open one) or on Escape. */
export function useOutside(onClose: () => void) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => {
      const el = e.target as HTMLElement
      const opener = `[aria-label="${CSS.escape(t('latex.reader.readingSettings'))}"], [aria-expanded]`
      if (!box.current?.contains(el) && !el.closest?.(opener)) onClose()
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key, true) }
  }, [onClose])
  return box
}

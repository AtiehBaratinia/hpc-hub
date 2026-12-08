import { useState } from 'react'

import { t } from '../../i18n'
import { clampWidth, keyStep, saveWidth, savedWidth, type Panel } from './width'

/** A side panel's remembered width, and the edge that changes it; put the edge inside the panel (it is `relative`). */
export function useWidth(panel: Panel) {
  const [width, setWidth] = useState(() => savedWidth(panel, window.innerWidth))
  const [dragging, setDragging] = useState(false)
  const set = (w: number) => { const c = clampWidth(panel, w, window.innerWidth); setWidth(c); saveWidth(panel, c) }
  const drag = (e: React.PointerEvent) => {
    e.preventDefault()
    const from = e.clientX, start = width
    setDragging(true)
    const move = (m: PointerEvent) => setWidth(clampWidth(panel, start + m.clientX - from, window.innerWidth))
    const up = (m: PointerEvent) => {
      setDragging(false)
      set(start + m.clientX - from)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const edge = (
    <div role="separator" aria-orientation="vertical" aria-label={t('app.resize')} tabIndex={0}
      aria-valuenow={width} title={t('app.resize')} onPointerDown={drag} onDoubleClick={() => set(panel.usual)}
      onKeyDown={(e) => { const d = keyStep(e.key, e.shiftKey); if (d) { e.preventDefault(); set(width + d) } }}
      className={`absolute inset-y-0 -right-[3px] z-10 w-[6px] cursor-col-resize outline-none hover:bg-accent/40
        focus-visible:bg-accent/40 ${dragging ? 'bg-accent/40' : ''}`} />
  )
  return { width, dragging, edge }
}

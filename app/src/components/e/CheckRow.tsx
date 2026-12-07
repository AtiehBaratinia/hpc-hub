import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

/** A checkbox row. after: beside the label but outside the checkbox (an (i) button), children: under the row (the
 * (i)'s note); with either, the whole row still checks the box, and after stops its own click from doing so. */
export function CheckRow({ label, value, checked, onChange, after, children }:
  { label: ReactNode; value?: ReactNode; checked: boolean; onChange: (on: boolean) => void; after?: ReactNode
    children?: ReactNode }) {
  const box = (
    <span className={`grid size-5 shrink-0 place-items-center rounded-[5px] border-[1.5px] ${checked
      ? 'border-accent bg-accent text-on-accent' : 'border-line-strong'}`}>{checked && <Check size={14} strokeWidth={3} />}
    </span>
  )
  if (after === undefined && children === undefined) {
    return (
      <button role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}
        className="flex min-h-12 w-full items-center gap-3 border-b border-line px-5 py-2 text-left hover:bg-hover
          active:bg-pressed">
        {box}
        <span className="min-w-0 flex-1 break-all">{label}</span>
        {value !== undefined && <span className="shrink-0 font-medium tabular-nums">{value}</span>}
      </button>
    )
  }
  // the checkbox's own click (and Space or Enter on it) reaches the row, which checks the box
  return (
    <div className="border-b border-line">
      <div onClick={() => onChange(!checked)}
        className="flex min-h-12 w-full cursor-default items-center gap-2.5 px-5 py-2 hover:bg-hover active:bg-pressed">
        <button type="button" role="checkbox" aria-checked={checked}
          className="flex min-w-0 items-center gap-3 text-left">
          {box}
          <span className="min-w-0 break-all">{label}</span>
        </button>
        {after}
        <span className="flex-1" />
        {value !== undefined && <span className="shrink-0 font-medium tabular-nums">{value}</span>}
      </div>
      {children}
    </div>
  )
}

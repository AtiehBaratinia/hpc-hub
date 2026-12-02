import { t } from '../../i18n'

export const FITS = ['page-width', 'page-fit', 'auto']
export const ZOOMS = ['auto', 'page-width', 'page-fit', '0.5', '0.75', '1', '1.25', '1.5', '2', '3']

/** What the zoom menu shows for a value: the fit's name, or the percent. */
export function zoomLabel(value: string): string {
  if (value === 'auto') return t('latex.pdf.zoom.automatic')
  if (value === 'page-width') return t('latex.pdf.zoom.fitWidth')
  if (value === 'page-fit') return t('latex.pdf.zoom.fitPage')
  return `${Math.round(Number(value) * 100)}%`
}

export type Scale = { value: string; percent: number }

/** Zoom and scroll by memory name, kept while the app runs. */
export const places = new Map<string, { scale: string; top: number; left: number }>()

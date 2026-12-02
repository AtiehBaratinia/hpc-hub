// The report as the review window shows it (ReportDialog.tsx): the fields report.preview gave, the note, the email.
import { t } from '../../i18n'


export type Preview = { kind: 'error' | 'user'; error: string; log: string; page: string; app: string; platform: string
  os: string }

const PLATFORMS: Record<string, string> = { linux: 'Linux', windows: 'Windows', macos: 'macOS', android: 'Android' }

/** The report as plain text, the way the window shows it. */
export function reportText(p: Preview, note: string, contact: string): string {
  const about = t('app.report.text.about', { app: p.app, platform: PLATFORMS[p.platform] ?? p.platform, os: p.os })
  const parts = [about + (p.page ? `\n${t('app.report.text.page', { page: p.page })}` : '')]
  if (p.error) parts.push(`${t('app.report.text.error')}\n${p.error}`)
  if (note.trim()) parts.push(`${t('app.report.text.note')}\n${note.trim()}`)
  if (contact.trim()) parts.push(`${t('app.report.text.email')}\n${contact.trim()}`)
  if (p.log) parts.push(`${t('app.report.text.log')}\n${p.log}`)
  return parts.join('\n\n')
}

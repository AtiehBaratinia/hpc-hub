// One part of the window around the pages (the sidebar, the header, the menu bar, a window like Settings, the helpers
// that wait for a sign-in question or an update) that throws while drawing: before, only the whole-app boundary
// caught it, and the window showed "HPC Hub stopped working" in place of everything (2026-12-06, the owner: "silent
// is bad", and the app must not go down with one piece). Now the rest goes on. The error is kept for a bug report;
// a part with a place of its own shows a short line there with Try again and Report, and one without (quiet) shows
// nothing there but a toast with the same two.
import { CircleAlert } from 'lucide-react'
import { Component, Fragment, useEffect, type ErrorInfo, type ReactNode } from 'react'

import { t } from '../../i18n'
import { EButton } from '../e/EButton'
import { useToast } from '../useToast'
import { caught } from './catchers'
import { openReport } from './open'

/** name: which part, in English, for the report's log only. className: the place and layout its line keeps when it
 * stopped (a column with room around it by default). */
type Props = { children: ReactNode; name: string; quiet?: boolean; className?: string }
type State = { error: string; report: string; tries: number }

const errorText = (e: unknown) => (e instanceof Error ? e.message || e.name : String(e))

export class PartBoundary extends Component<Props, State> {
  state: State = { error: '', report: '', tries: 0 }

  static getDerivedStateFromError(e: unknown) {
    return { error: errorText(e) }
  }

  componentDidCatch(e: unknown, info: ErrorInfo) {
    const message = t('app.report.partStopped', { error: errorText(e) })
    const stack = [e instanceof Error ? e.stack ?? '' : '', info.componentStack?.trim() ?? ''].filter(Boolean)
    caught({ message: `${message} (${this.props.name})`, stack: stack.join('\n\n') }, false)  // the message is below
    this.setState({ report: [`${message} (${this.props.name})`, ...stack].join('\n\n') })
  }

  /** Draw it again: a slip (an answer that came in an odd order) often does not happen twice. */
  retry = () => this.setState((s) => ({ error: '', report: '', tries: s.tries + 1 }))

  render() {
    // keyed by the tries, so Try again starts the part over clean
    if (!this.state.error) return <Fragment key={this.state.tries}>{this.props.children}</Fragment>
    const report = this.state.report || this.state.error
    if (this.props.quiet) return <StoppedToast error={this.state.error} report={report} onRetry={this.retry} />
    return (
      <div role="alert" className={`flex items-center justify-center gap-2 text-center
        ${this.props.className ?? 'flex-col p-3'}`}>
        <CircleAlert size={18} className="text-dim" />
        <p className="text-sm text-dim">{t('app.report.thisPartStopped')}</p>
        <div className="flex flex-wrap items-center justify-center gap-1">
          <EButton small onClick={this.retry}>{t('common.retry')}</EButton>
          <EButton small kind="quiet" onClick={() => openReport({ kind: 'error', error: report })}>
            {t('app.report.link')}</EButton>
        </div>
      </div>
    )
  }
}

/** Nothing on screen where the part was: the toast says it, with Try again and Report. */
function StoppedToast({ error, report, onRetry }: { error: string; report: string; onRetry: () => void }) {
  const toast = useToast()
  useEffect(() => toast(t('app.report.partStopped', { error }), { kind: 'error',
    action: { label: t('common.retry'), run: onRetry }, report: { kind: 'error', error: report } }),
  [toast, error, report, onRetry])
  return null
}

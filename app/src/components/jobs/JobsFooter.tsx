import { t, tn } from '../../i18n'
import type { JobList } from '../../types/jobs'
import { usageText } from './format'

export function JobsFooter({ list, updated }: { list: JobList | null; updated: string }) {
  const usage = list ? usageText(list.accounts) : ''
  return (
    <footer className="sticky bottom-0 z-20 flex h-11 shrink-0 items-center gap-4 border-t border-line bg-window px-4 text-sm">
      <span className="shrink-0 text-dim">
        {list ? tn('clusters.jobs.footer.count', list.jobs.length, { time: updated }) : t('common.loading')}</span>
      <span className="min-w-0 flex-1 truncate text-right" title={usage && t('clusters.jobs.footer.suHelp')}>
        {usage}</span>
    </footer>
  )
}

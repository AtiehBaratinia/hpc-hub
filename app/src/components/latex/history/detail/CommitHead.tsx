import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'

import { t, tn, tx } from '../../../../i18n'
import type { HCommit } from '../../../../types/history'
import { useToast } from '../../../useToast'
import { fullDate, when } from '../format'
import { Avatar } from '../ui/Avatar'
import { AskButton } from './AskButton'

export function CommitHead({ commit, switcher, onAsk }: { commit: HCommit; switcher: ReactNode; onAsk: () => void }) {
  const toast = useToast()
  const lines = commit.added + commit.removed
  return (
    <div className="shrink-0 border-b border-line px-6 pt-4 pb-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold select-text">{commit.subject}</h2>
          {commit.body && <p className="mt-1 max-w-[760px] whitespace-pre-line text-dim select-text">{commit.body}</p>}
        </div>
        <AskButton onClick={onAsk} label={t('latex.history.commitHead.ask')} />
        {switcher}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-dim">
        <Avatar name={commit.author} size={20} />
        {tx('latex.history.commitHead.committed', { author: <b className="text-text">{commit.author}</b>,
          when: Date.now() / 1000 - commit.time < 2 * 86400
            ? t('latex.history.commitHead.whenAndDate', { when: when(commit.time), date: fullDate(commit.time) })
            : fullDate(commit.time) })}
        <button onClick={() => navigator.clipboard.writeText(commit.hash).then(() => toast(t('latex.history.commitHead.idCopied')))
          .catch(() => toast(t('common.couldNotCopy')))} title={t('latex.history.commitHead.copyId')}
          className="flex items-center gap-1 rounded bg-pill px-1.5 font-mono text-xs hover:bg-pressed">
          {commit.short} <Copy size={11} /></button>
        <span>{t('latex.history.commitHead.changed', { files: tn('latex.history.commitHead.files', commit.files.length),
          lines: tn('latex.history.commitHead.lines', lines) })}</span>
        {commit.tags.map((tag) => <span key={tag} className="rounded border border-line-strong px-1.5 text-xs">{tag}</span>)}
      </div>
    </div>
  )
}

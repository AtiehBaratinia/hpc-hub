import { ArrowDown, ArrowUp, GitBranch, GitCommitHorizontal, History } from 'lucide-react'
import { useState } from 'react'

import { t } from '../../../i18n'
import { MenuButton } from '../ui/MenuButton'
import { Popover } from '../ui/Popover'
import { GitDialog } from './GitDialog'
import type { Where } from './where'

/** Push, Get the latest and the timeline run in the History tab, which always pulls first. */
type SafeGit = { push: () => void; pull: () => void; timeline: () => void }

export function GitMenu({ where, before, onPulled, safe }: { where: Where; before: () => Promise<boolean>;
  onPulled: () => void; safe: SafeGit }) {
  const [dialog, setDialog] = useState(false)
  return (
    <>
      <Popover width={300} button={(open, toggle) => (
        <button onClick={toggle} title={t('latex.git.gitMenu.title')}
          className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold ${open ? 'bg-selected' : 'hover:bg-hover'}`}>
          <GitBranch size={16} /> {t('latex.git.gitMenu.button')}</button>
      )}>
        {(close) => <>
          <MenuButton icon={<ArrowDown size={16} />} label={t('latex.git.gitMenu.latest')} hint={t('latex.git.gitMenu.latestHint')}
            onClick={() => { close(); safe.pull() }} />
          <MenuButton icon={<ArrowUp size={16} />} label={t('latex.git.gitMenu.push')} hint={t('latex.git.gitMenu.pushHint')}
            onClick={() => { close(); safe.push() }} />
          <MenuButton icon={<History size={16} />} label={t('latex.git.gitMenu.timeline')} hint={t('latex.git.gitMenu.timelineHint')}
            onClick={() => { close(); safe.timeline() }} />
          <div className="my-1 border-t border-line" />
          <MenuButton icon={<GitCommitHorizontal size={16} />} label={t('latex.git.gitMenu.more')}
            onClick={() => { close(); setDialog(true) }} />
        </>}
      </Popover>
      {dialog && <GitDialog where={where} before={before} onClose={() => setDialog(false)} onPulled={onPulled} />}
    </>
  )
}

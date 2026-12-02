// One session in the list, the desktop's row: its logo, name, what runs and where, and ⋮ (an agent's remote control
// or ChatGPT's pairing code, Rename, Stop). A tap opens an agent's chat; a session with no chat (a shell, VS Code)
// only has its ⋮ here, as the phone shows no terminal.
import { Copy, ExternalLink, MoreVertical } from 'lucide-react'

import { openLink } from '@shared/components/app/openLink'
import { sessionLines } from '@shared/components/terminals/sessionText'
import { openSession } from '@shared/components/terminals/tabs'
import { LiveIcon } from '@shared/components/terminals/workspace/LiveIcon'
import { isDead, type Mark } from '@shared/components/terminals/workspace/marks'
import { openKept } from '@shared/components/terminals/workspace/open'
import { RowSub } from '@shared/components/terminals/workspace/RowSub'
import type { DeadJob, KeptTab } from '@shared/components/terminals/workspace/types'
import { copyText } from '@shared/components/terminals/xterm'
import { t } from '@shared/i18n'
import { sessionKind, type TmuxSession } from '@shared/types/terminals'
import { Menu, useToast } from '../../ui'
import { useSessionMenu } from './sessionMenu'

/** mark: live, or how it stands when it isn't running; kept, job: what the cluster keeps about its tab (a chat whose
 *  node is gone opens as its tab, with Continue). */
export function TerminalRow({ cluster, s, nodes, open, onRefresh, chat = true, mark = '', kept, job }: {
  cluster: string; s: TmuxSession; nodes: Record<string, string> | null; open: boolean; onRefresh: () => void
  chat?: boolean; mark?: Mark; kept?: KeptTab; job?: DeadJob
}) {
  const toast = useToast()
  const { title, sub } = sessionLines(s, open, nodes)
  const dead = isDead(mark)
  const show = () => (dead && kept && !open ? openKept(cluster, kept, job ?? {}) : openSession(cluster, s))
  const { items, dialog } = useSessionMenu({ cluster, name: s.name, kind: s.kind, node: s.node, title: s.title },
    onRefresh)
  const code = s.remote.startsWith('code:')
  const remote = () => {
    if (!code) return openLink(s.remote).catch((e) => toast(t('phone.sessions.menu.couldNotOpen', { error: String(e) })))
    void copyText(s.remote.slice(5)).then(() =>
      toast(t('phone.sessions.menu.pairingCopied', { code: s.remote.slice(5) })))
  }
  return (
    <div onClick={chat ? show : undefined} className={`flex min-h-14 items-center gap-3
      border-b border-line py-2 pr-1.5 pl-4 ${chat ? 'active:bg-pressed' : ''}`}>
      <LiveIcon mark={mark} agent={s.agent} session={s.name} size={20} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className={dead ? 'text-faint' : chat ? '' : 'text-dim'}>{title}</div>
        <div className="text-sm text-dim">
          <RowSub mark={mark} kept={kept} job={job} what={sessionKind(s)} node={s.node} otherwise={sub} /></div>
      </div>
      <span className="contents" onClick={(e) => e.stopPropagation()}>
        <Menu label={t('phone.sessions.menu.more')} groups={[...(code || s.remote.startsWith('http') ? [[{ label: code
          ? t('phone.sessions.menu.copyPairing') : t('phone.sessions.menu.openClaude'), icon: code ? Copy : ExternalLink,
          onClick: () => void remote() }]] : []), items]} trigger={<MoreVertical size={18} />}
          className="grid size-10 shrink-0 place-items-center rounded-md text-dim active:bg-pressed" />
        {dialog}
      </span>
    </div>
  )
}

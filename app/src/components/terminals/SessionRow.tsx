import { Folder } from 'lucide-react'
import { Fragment } from 'react'

import { t } from '../../i18n'
import type { TmuxSession } from '../../types/terminals'
import { openLink } from '../app/openLink'
import { useToast } from '../useToast'
import { SessionIcon } from './SessionIcon'
import { SessionMenu } from './SessionMenu'
import { folderText, sessionLines } from './sessionText'
import { openSession } from './tabs'
import { copyText } from './xterm'

export function SessionRow({ cluster, s, nodes, homes, open, selected, onRefresh }: {
  cluster: string; s: TmuxSession; nodes: Record<string, string> | null; homes?: string[]; open: boolean
  selected: boolean; onRefresh: () => void
}) {
  const toast = useToast()
  const { title, sub } = sessionLines(s, open, nodes)
  const folder = folderText(s.path, homes)
  const code = s.remote.startsWith('code:')
  const remoteAction = () => {
    if (!code) return openLink(s.remote)
    copyText(s.remote.slice(5)).then(() =>
      toast(t('terminals.row.pairingCopied', { code: s.remote.slice(5) })))
  }
  return (
    <div onClick={() => openSession(cluster, s)} title={s.path ? t('terminals.row.tipIn', { name: s.name, kind: s.kind, path: s.path }) : t('terminals.row.tip', { name: s.name, kind: s.kind })}
      className={`flex min-h-12 items-center gap-3 border-b border-line py-1.5 pr-1.5 pl-4 ${
        selected ? 'bg-selected' : 'hover:bg-hover active:bg-pressed'}`}>
      <SessionIcon agent={s.agent} session={s.name} />
      <div className="min-w-0 flex-1">
        <div className="break-words">{title}</div>
        <div className="text-sm break-words text-dim">{sub}</div>
        {folder && <div className="flex min-w-0 items-start gap-1 text-dim">
          <Folder size={13} className="mt-0.5 shrink-0" /><span className="min-w-0 font-mono text-xs break-words">
            {folder.split('/').map((part, i) => <Fragment key={i}>{i ? <>/<wbr /></> : ''}{part}</Fragment>)}</span>
        </div>}
      </div>
      {(code || s.remote.startsWith('http')) && (
        <button onClick={(e) => { e.stopPropagation(); remoteAction() }}
          title={code ? t('terminals.row.copyCodeTip', { code: s.remote.slice(5) }) : t('terminals.row.openRemote', { url: s.remote })}
          className="h-8 shrink-0 rounded-md border border-line-strong px-2.5 text-sm font-semibold hover:bg-hover">
          {code ? t('terminals.links.copyCode') : t('common.open')}</button>
      )}
      <SessionMenu target={{ cluster, name: s.name, kind: s.kind, node: s.node, title: s.title }} onChanged={onRefresh} />
    </div>
  )
}

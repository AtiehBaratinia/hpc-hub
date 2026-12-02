import type { ReactNode } from 'react'

import { t } from '../../../i18n'
import { Button } from '../../ui/Button'
import type { Draft } from '../drafts'
import type { OpenFile } from '../store'
import { time } from './time'

export type Banner =
  | { kind: 'changed' }
  | { kind: 'agent'; agent: string; before: string }
  | { kind: 'deleted' }
  | { kind: 'draft'; draft: Draft; stale: boolean }

/** What happened to the open file (changed on the cluster, by an agent, gone, a kept draft) and what to do. */
export function BannerRow({ file, banner, clusterName, onDismiss, onReload, onCompare, onUndo, onSaveAgain, onRestore,
  onCompareDraft, onDiscardDraft }: {
  file: OpenFile; banner: Banner; clusterName: string; onDismiss: () => void; onReload: () => void
  onCompare: () => void; onUndo: (before: string) => void; onSaveAgain: () => void
  onRestore: (d: Draft) => void; onCompareDraft: (d: Draft) => void; onDiscardDraft: (d: Draft) => void
}) {
  let text: string
  let actions: ReactNode
  if (banner.kind === 'changed') {
    text = t('code.banner.changed', { name: file.name, cluster: clusterName })
    actions = <><Button size="sm" onClick={onCompare}>{t('code.banner.compare')}</Button>
      <Button size="sm" onClick={onReload}>{t('code.banner.useTheirs', { cluster: clusterName })}</Button>
      <Button size="sm" onClick={onSaveAgain}>{t('code.banner.saveMine')}</Button></>
  } else if (banner.kind === 'agent') {
    text = t('code.banner.agent', { agent: banner.agent, name: file.name })
    actions = <><Button size="sm" kind="ghost" onClick={() => onUndo(banner.before)}>{t('code.banner.undo')}</Button>
      <Button size="sm" onClick={onDismiss}>{t('code.banner.keep')}</Button></>
  } else if (banner.kind === 'deleted') {
    text = t('code.banner.deleted', { name: file.name, cluster: clusterName })
    actions = <><Button size="sm" kind="ghost" onClick={onDismiss}>{t('common.hide')}</Button>
      <Button size="sm" onClick={onSaveAgain}>{t('code.banner.saveAgain')}</Button></>
  } else {
    const d = banner.draft
    text = banner.stale ? t('code.banner.staleDraft', { time: time(d.at), name: file.name })
      : t('code.banner.draft', { time: time(d.at) })
    actions = banner.stale
      ? <><Button size="sm" kind="ghost" onClick={() => onDiscardDraft(d)}>{t('code.banner.discard')}</Button>
          <Button size="sm" onClick={() => onCompareDraft(d)}>{t('code.banner.compare')}</Button></>
      : <><Button size="sm" kind="ghost" onClick={() => onDiscardDraft(d)}>{t('code.banner.discard')}</Button>
          <Button size="sm" kind="primary" onClick={() => onRestore(d)}>{t('code.banner.restore')}</Button></>
  }
  return (
    <div role="status" className="flex shrink-0 items-center gap-2 border-b border-line bg-soft px-4 py-1.5">
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      {actions}
    </div>
  )
}

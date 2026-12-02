import { useState } from 'react'

import { call } from '../../rpc'
import type { Cluster, Session } from '../../types/clusters'
import { setActiveCluster } from '../clusters/active'
import { shortName } from '../clusters/loginCopy'
import { SessionDot } from '../clusters/SessionDot'
import { ConfirmDialog } from '../e/ConfirmDialog'
import { ContextMenu, type MenuItem } from '../files/ContextMenu'
import { useToast } from '../useToast'
import type { Page } from './pages'
import { leftText, useTimeLeft } from './watch'

export function FooterLine({ c, s, onPick }: { c: Cluster; s: Session; onPick: (p: Page) => void }) {
  const left = useTimeLeft(c.id, s.job ?? '')
  const toast = useToast()
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null)
  const [ask, setAsk] = useState<'' | 'release' | 'disconnect'>('')
  const what = !s.connected ? (s.state === 'Connected' ? 'VPN only' : s.state)
    : s.node ? [s.node, left !== null && leftText(left)].filter(Boolean).join(' · ') : 'no node'
  const run = (method: string) => { call(method, { cluster: c.id }).catch((e: Error) => toast(e.message)) }
  // right click: Release node and Disconnect, red, as in the card's ⋮ menu (2026-12-01, the owner)
  const items: MenuItem[] = [
    ...(s.connected && s.node ? [{ label: s.owned ? 'Release node' : 'Stop using this node', danger: true,
      onClick: () => (s.owned ? setAsk('release') : run('clusters.release_node')) }] : []),
    ...(s.state === 'Connected' ? [{ label: 'Disconnect', danger: true,
      onClick: () => (s.node && s.owned ? setAsk('disconnect') : run('clusters.disconnect')) }] : []),
  ]
  const short = shortName(c)
  return (
    <>
      <button onClick={() => { setActiveCluster(c.id); onPick('clusters') }} title={`${c.name}: ${what}`}
        onContextMenu={(e) => {
          if (!items.length) return
          e.preventDefault()
          setMenuAt({ x: e.clientX, y: e.clientY })
        }}
        className="flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left hover:bg-hover">
        <SessionDot session={s} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{short}</span>
          <span className={`block truncate text-xs ${left !== null && left <= 15 * 60 ? 'font-semibold text-text' : 'text-dim'}`}>
            {what}</span>
        </span>
      </button>
      {menuAt && <ContextMenu x={menuAt.x} y={menuAt.y} sections={[items]} onClose={() => setMenuAt(null)} />}
      {ask === 'release' && <ConfirmDialog title={`Release node ${s.node}?`} danger keep="Keep it"
        confirm="Release node" onConfirm={() => run('clusters.release_node')} onClose={() => setAsk('')}
        text={<><p>Anything running on it stops.</p><p>You stay connected, and your files stay where they are.</p></>} />}
      {ask === 'disconnect' && <ConfirmDialog title={`Disconnect ${short}?`} keep="Stay connected" confirm="Disconnect"
        text={`Node ${s.node} keeps running, with your terminals and agents. Connect again to use it. To end it, use Release node.`}
        onConfirm={() => run('clusters.disconnect')} onClose={() => setAsk('')} />}
    </>
  )
}

import { PanelLeftOpen, SquareTerminal } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useListings, useLive } from '../components/terminals/data'
import { NewTerminalDialog } from '../components/terminals/NewTerminal'
import { SessionList } from '../components/terminals/SessionList'
import { setNotify } from '../components/terminals/tabNotify'
import { TabStrip } from '../components/terminals/TabStrip'
import { TerminalView } from '../components/terminals/TerminalView'
import { useTabs } from '../components/terminals/useTabs'
import { NodeWindowHost } from '../components/terminals/workspace/NodeWindow'
import { BringBackBanners } from '../components/terminals/workspace/Notes'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { IconButton } from '../components/ui/IconButton'
import { useToast } from '../components/useToast'
import { t } from '../i18n'
import { usePageParams } from '../nav'

let listShown = true  // kept while you visit other pages

export function Terminals() {
  const toast = useToast()
  useEffect(() => setNotify(toast), [toast])
  const { tabs, current } = useTabs()
  const live = useLive()
  const { listings, refresh } = useListings(live)
  const [list, setListState] = useState(listShown)
  const setList = (on: boolean) => { listShown = on; setListState(on) }
  const params = usePageParams()  // { cluster, new: '1', folder? }: a cluster card's or a project's Terminal
  const [creating, setCreating] = useState(params.new === '1')
  // File > New terminal (Ctrl+Shift+T) while this page shows: opened again with new=1
  const [seen, setSeen] = useState(params)
  if (seen !== params) { setSeen(params); if (params.new === '1') setCreating(true) }
  const newTerminal = () => (live.length ? setCreating(true) : toast(t('terminals.page.connectFirst')))

  return (
    <div className="flex h-full">
      {list ? (
        <aside className="flex w-[290px] shrink-0 flex-col border-r border-line">
          <SessionList live={live} listings={listings} tabs={tabs} current={current} onRefresh={refresh}
            onNew={newTerminal} onHide={() => setList(false)} />
        </aside>
      ) : (
        <div className="flex shrink-0 flex-col items-center border-r border-line px-1 py-2">
          <IconButton icon={PanelLeftOpen} label={t('terminals.page.showSessions')} onClick={() => setList(true)} />
        </div>
      )}
      <section className="flex min-w-0 flex-1 flex-col">
        {tabs.length > 0 && <TabStrip tabs={tabs} current={current} onChanged={refresh} />}
        <BringBackBanners />
        <div className="relative min-h-0 flex-1">
          {tabs.map((t) => <TerminalView key={t.key} tab={t} shown={t.key === current} rail />)}
          {!tabs.length && (
            <EmptyState icon={SquareTerminal} title={t('terminals.page.nothingOpen')}
              text={list ? t('terminals.page.emptyWithList') : t('terminals.page.empty')}
              action={<Button kind="primary" onClick={newTerminal}>{t('terminals.newTerminal.title')}</Button>} />
          )}
        </div>
      </section>
      {creating && live.length > 0 && <NewTerminalDialog live={live} cluster={params.cluster}
        folder={params.folder} onClose={() => setCreating(false)}
        onOpened={() => setTimeout(refresh, 2000)} />}
      <NodeWindowHost />
    </div>
  )
}

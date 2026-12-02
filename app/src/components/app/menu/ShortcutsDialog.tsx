// Help > Keyboard shortcuts (Ctrl+/): every shortcut, from the same list as the menu and the keys (commands.ts).
import { useState } from 'react'

import { t } from '../../../i18n'
import { SearchField } from '../../e/SearchField'
import { Dialog } from '../../ui/Dialog'
import { searchShortcuts, shortcutGroups, type MenuContext } from './commands'

export function ShortcutsDialog({ context, onClose }: { context: MenuContext; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const groups = searchShortcuts(shortcutGroups(context), query)
  return (
    <Dialog title={t('app.menu.dialog.title')} onClose={onClose} width={620}>
      <div className="sticky top-0 z-10 bg-window pt-1 pb-2">
        <SearchField value={query} onChange={setQuery} placeholder={t('app.menu.dialog.search')} autoFocus />
      </div>
      {groups.map((g) => (
        <section key={g.group}>
          <h3 className="pt-4 pb-1.5 text-xs font-semibold tracking-wide text-dim uppercase">{g.title}</h3>
          {g.rows.map((r) => (
            <div key={r.id} className="flex min-h-10 items-center gap-3 border-t border-line py-1.5">
              <div className="min-w-0 flex-1">
                {r.label}
                {r.note && <div className="text-sm text-dim">{r.note}</div>}
              </div>
              <span className="flex shrink-0 items-center gap-1" aria-label={r.keys.join(' ')}>
                {r.keys.map((k, i) => (
                  <kbd key={i} className="inline-grid h-6 min-w-6 place-items-center rounded-[5px] bg-soft px-1.5 font-sans
                    text-xs font-semibold text-text shadow-[inset_0_-1px_0_var(--color-line-strong)]">{k}</kbd>
                ))}
              </span>
            </div>
          ))}
        </section>
      ))}
      {!groups.length && <p className="py-5 text-dim">{t('app.menu.dialog.none')}</p>}
      {!query && <p className="pt-4 text-sm text-dim">{t('app.menu.dialog.terminalNote')}</p>}
    </Dialog>
  )
}

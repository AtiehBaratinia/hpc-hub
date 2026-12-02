// The Code page's files close to a thin bar and open again, as Terminals' sessions do (2026-12-02, the owner:
// "I should be able to close and open this as well").
import { describe, expect, it } from 'vitest'

import { t } from '../../../i18n'
import code from '../../../pages/Code.tsx?raw'
import pane from './TreePane.tsx?raw'

describe('the Code page hides and shows its files', () => {
  it('the files have a Hide button', () => {
    expect(pane).toContain("<IconButton icon={PanelLeftClose} label={t('code.treePane.hideFiles')} small onClick={onHide} />")
    expect(t('code.treePane.hideFiles')).toBe('Hide files')
  })
  it('hidden, a thin bar offers Show files, and the choice lasts while you visit other pages', () => {
    expect(code).toContain('{tree ? <TreePane')
    expect(code).toContain("<IconButton icon={PanelLeftOpen} label={t('code.page.showFiles')} onClick={() => setTree(true)} />")
    expect(t('code.page.showFiles')).toBe('Show files')
    expect(code).toMatch(/let treeShown = true[\s\S]*useState\(treeShown\)[\s\S]*treeShown = on/)
  })
})

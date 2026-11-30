// The file table's drawing, read from its source (these unit tests run without a page to draw in).
// A click or an arrow key in a folder of 5,000 entries drew every row again: 400 ms each time. Now a row is drawn
// again only when its own entry, pick, keyboard place or drop mark changes.
import { describe, expect, it } from 'vitest'

import page from '../../pages/Files.tsx?raw'
import table from './FileTable.tsx?raw'

describe('a big folder stays quick', () => {
  it('each row is its own memo, given only what changes it', () => {
    expect(table).toContain('const FileRow = memo(function FileRow(')
    expect(table).toContain('{entries.map((e) => <FileRow key={e.name} e={e} on={picked.has(e.name)} current={e.name === selected}')
    expect(table).toContain('over={over === e.name} act={act} />)}')
  })

  it('the rows get the same handlers every draw, which call the latest ones', () => {
    expect(table).toContain('const [act] = useState<RowActions>(() => ({')
    expect(table).toContain('useLayoutEffect(() => { latest.current = { dragStart, dragOver, drop, click, menu, onOpen } })')
    for (const h of ['dragStart', 'dragOver', 'drop', 'click', 'menu']) {
      expect(table).toContain(`${h}: (ev, e) => latest.current.${h}(ev, e)`)
    }
    expect(table).toContain('open: (e) => latest.current.onOpen(e)')
  })

  it('a row still picks, opens, drags and takes a drop as before', () => {
    expect(table).toContain('onClick={(ev) => act.click(ev, e)} onDoubleClick={() => act.open(e)} onContextMenu={(ev) => act.menu(ev, e)}')
    expect(table).toContain('draggable onDragStart={(ev) => act.dragStart(ev, e)} onDragOver={(ev) => act.dragOver(ev, e)}')
    expect(table).toContain('leave: (e) => setOver((o) => (o === e.name ? null : o)), end: () => setOver(null)')
  })

  it('the entries are sorted once per listing or sort, not on every draw', () => {
    expect(page).toContain('const entries = useMemo(() => listing ? sorted(listing.entries, sort) : [], [listing, sort])')
  })
})

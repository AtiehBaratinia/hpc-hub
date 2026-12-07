// A part that throws while drawing stops alone (PartBoundary), and errors nothing caught are kept (catchers.ts):
// "silent is bad", and one piece must not take the window down (2026-12-06). These tests run without a page, so the
// boundary's steps are called the way React calls them, and its drawing is read as HTML.
import { isValidElement, type ReactElement, type SetStateAction } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import app from '../../App.tsx?raw'
import { en } from '../../i18n'
import appKeys from '../app/AppKeys.tsx?raw'
import { caught, installCatchers, onCaught } from './catchers'
import { PartBoundary } from './PartBoundary'
import { caughtLines, forgetAll } from './recent'

vi.mock('./open', () => ({ openReport: vi.fn() }))

afterEach(() => { forgetAll(); vi.unstubAllGlobals() })

type Props = ConstructorParameters<typeof PartBoundary>[0]
/** The boundary as React drives it: it threw while drawing, then componentDidCatch. */
function crashed(props: Omit<Props, 'children'> & { children?: Props['children'] }, error: unknown) {
  const b = new PartBoundary({ children: <p>the sidebar</p>, ...props })
  b.setState = ((u: SetStateAction<typeof b.state>) => {
    b.state = { ...b.state, ...(typeof u === 'function' ? u(b.state) : u) }
  }) as typeof b.setState
  b.state = { ...b.state, ...PartBoundary.getDerivedStateFromError(error) }
  b.componentDidCatch(error, { componentStack: '\n    at Sidebar\n    at App' })
  return b
}

describe('a part that throws while drawing', () => {
  it('draws its children as they are while nothing is wrong', () => {
    expect(renderToStaticMarkup(<PartBoundary name="sidebar"><p>the sidebar</p></PartBoundary>))
      .toBe('<p>the sidebar</p>')
  })

  it('shows a short line in its place with Try again and Report, not a blank window', () => {
    const html = renderToStaticMarkup(crashed({ name: 'sidebar' }, new TypeError('x is undefined')).render())
    expect(html).toContain('role="alert"')
    expect(html).toContain(en.app.report.thisPartStopped)
    expect(html).toContain(en.common.retry)
    expect(html).toContain(en.app.report.link)
    expect(html).not.toContain('the sidebar')
  })

  it('keeps the error for a bug report: what it said, which part, and where', () => {
    const b = crashed({ name: 'sidebar' }, new TypeError('x is undefined'))
    expect(caughtLines().at(-1)).toContain('A part of the window stopped working: x is undefined (sidebar)')
    expect(b.state.report).toContain('at Sidebar')
    expect(b.state.report).toContain('TypeError')
  })

  it('a thrown string is kept as it is', () => {
    crashed({ name: 'header' }, 'no title')
    expect(caughtLines().at(-1)).toContain('stopped working: no title (header)')
  })

  it('Try again draws the part again, as new', () => {
    const b = crashed({ name: 'sidebar' }, new Error('boom'))
    b.retry()
    expect(b.state).toMatchObject({ error: '', tries: 1 })
    const again = b.render() as ReactElement
    expect(again.key).toBe('1')  // a new key: the part starts over instead of keeping what broke
    expect(renderToStaticMarkup(again)).toBe('<p>the sidebar</p>')
  })

  it('the line is not also a toast (one message, not two)', () => {
    const shown = vi.fn()
    const off = onCaught(shown)
    crashed({ name: 'sidebar' }, new Error('once'))
    off()
    expect(shown).not.toHaveBeenCalled()
  })

  it('a quiet part (no place on screen) draws nothing there, and hands Try again to its toast', () => {
    const b = crashed({ name: 'sign-in questions', quiet: true }, new Error('boom'))
    const el = b.render()
    expect(isValidElement(el)).toBe(true)
    const props = (el as ReactElement<{ error: string; report: string; onRetry: () => void }>).props
    expect(props.error).toBe('boom')
    expect(props.report).toContain('(sign-in questions)')
    expect(props.onRetry).toBe(b.retry)
  })
})

describe('around the main parts of the window', () => {
  it('each page, and the whole app', () => {
    expect(app).toMatch(/<PageBoundary key=\{page\}>/)
  })
  it('the sidebar and the header, each with its own line', () => {
    expect(app).toMatch(/<PartBoundary name="sidebar"[^>]*>\s*<Sidebar /)
    expect(app).toMatch(/<PartBoundary name="header"[^>]*>\s*<HeaderBar /)
  })
  it('the helpers with no place of their own, each on its own', () => {
    for (const part of ['Questions', 'UpdateChecker', 'LinkPicker', 'ReportHost']) {
      expect(app).toMatch(new RegExp(`<PartBoundary name="[^"]+" quiet><${part} /></PartBoundary>`))
    }
  })
  it("the menu bar, the menu's windows and the quit window", () => {
    expect(appKeys).toMatch(/<PartBoundary name="menu bar" quiet><MenuBar /)
    expect(appKeys).toMatch(/<PartBoundary name="menu window" quiet>\s*\{settings && <PreferencesDialog/)
    expect(appKeys).toContain('<PartBoundary name="quit window" quiet>{quit.dialog}</PartBoundary>')
  })
})

describe('errors nothing caught', () => {
  const event = (type: string, more: Record<string, unknown>) => Object.assign(new Event(type), more)

  it('a script error and a promise nobody waited for are both kept, and shown once', () => {
    const win = new EventTarget()
    vi.stubGlobal('window', win)
    const shown = vi.fn()
    const off = onCaught(shown)
    installCatchers()
    win.dispatchEvent(event('error', { error: new Error('a script error'), message: 'a script error' }))
    win.dispatchEvent(event('unhandledrejection', { reason: new Error('a lost promise') }))
    off()
    expect(caughtLines().map((l) => l.slice(10))).toEqual(['a script error', 'a lost promise'])
    expect(shown.mock.calls.map(([c]) => c.message)).toEqual(['a script error', 'a lost promise'])
  })

  it('the browser saying a resize took two frames is left out', () => {
    caught({ message: 'ResizeObserver loop completed with undelivered notifications.', stack: '' })
    expect(caughtLines()).toEqual([])
  })
})

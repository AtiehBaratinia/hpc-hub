// 2026-11-29 report: on Linux the window went blank ("the window's web process stopped") while Terminals was open.
// The core dumps of the AppImage's WebKitGTK 2.50.4 all stop in WebCore::Layout::InlineContentConstrainer::prettifyRange:
// an out-of-range index in the layout of `text-wrap: pretty` (WebKit bug 306377), which aborts the web process.
// macOS runs the same WebKit layout code, so only Chromium (WebView2 on Windows, Android's WebView) gets it.

type Root = { dataset: DOMStringMap }

/** True when the page runs in Chromium, whose `text-wrap: pretty` is safe. WebKit's user agent has no Chrome/. */
export function prettyWrapSafe(userAgent: string): boolean {
  return /\b(?:Chrome|Chromium|Edg)\/\d/.test(userAgent)
}

/** Once, at start (main.tsx), before the first paint: index.css turns `text-wrap: pretty` on only under
 *  data-wrap="pretty". */
export function installTextWrap(root: Root = document.documentElement, userAgent = navigator.userAgent) {
  if (prettyWrapSafe(userAgent)) root.dataset.wrap = 'pretty'
  else delete root.dataset.wrap
}

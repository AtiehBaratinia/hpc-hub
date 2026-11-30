// Terminal output comes base64 encoded (a read can end inside a UTF-8 character), a batch of up to 64 KB at a time.
// Uint8Array.from(atob(s), fn) called a function per byte: in the Linux webview (WebKitGTK 2.54) that was 0.93 ms a
// 64 KB batch, 3.7 us a keystroke's echo; in Chromium (Windows) about half of all the work output took, the drawing
// included. The browser's own decoder does it at once where there is one (WebKitGTK 2.54: 43 us a batch); elsewhere
// a plain loop over atob's text (3.3x faster in WebKit, 30x in Chromium).

type FromBase64 = (base64: string) => Uint8Array

function viaAtob(base64: string): Uint8Array {
  const text = atob(base64)
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out
}

/** The decoder: native, if the browser has Uint8Array.fromBase64, else viaAtob. Takes native to test both. */
export function decoder(native = (Uint8Array as { fromBase64?: FromBase64 }).fromBase64): FromBase64 {
  return native ? (base64) => native.call(Uint8Array, base64) : viaAtob
}

export const bytes = decoder()

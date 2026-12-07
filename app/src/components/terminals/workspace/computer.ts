// A made-up id for this computer (or phone), so the kept tabs can tell whether another one saved them last. Only a
// convenience: without storage every start is a new id, and the note about the other computer may show once more.
const KEY = 'hpc-hub.computer'
let mine = ''

export function computerId(): string {
  if (mine) return mine
  try { mine = localStorage.getItem(KEY) ?? '' } catch { /* quiet: no storage */ }
  if (!mine) {
    mine = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')
    try { localStorage.setItem(KEY, mine) } catch { /* quiet: no storage */ }
  }
  return mine
}

export function stored(key: string, fallback: string) {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }  // quiet: no storage
}

export function store(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* quiet: private window */ }
}

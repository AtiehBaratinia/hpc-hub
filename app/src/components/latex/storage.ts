export function remembered<T extends string>(key: string, fallback: T): T {
  try { return (localStorage.getItem(key) as T) || fallback } catch { return fallback }  // quiet: no storage
}

export function remember(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* quiet: private window */ }
}

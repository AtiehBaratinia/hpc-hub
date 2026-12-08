// "Opened the tabs you have on your other computer": said once on this computer, not at every connect (the owner,
// 2026-12-08: "show thing only one time to user not many times")
const KEY = 'hpc-hub.tabs-elsewhere-said'

/** True the first time only: then the notice shows, and never again here. */
export function sayElsewhereOnce(): boolean {
  try {
    if (localStorage.getItem(KEY)) return false
    localStorage.setItem(KEY, '1')
  } catch { /* quiet: no storage, so it may show again next time */ }
  return true
}

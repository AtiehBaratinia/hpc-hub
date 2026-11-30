// A terminal that isn't on screen (another tab is shown, or its chat covers it) drew every piece of its output all the
// same: xterm stops drawing only when its screen leaves the window (it watches with an IntersectionObserver), and
// visibility: hidden or a cover over it don't count as leaving. With an agent writing in four hidden tabs that was
// more than half of the page's work (Chromium, 5 s: 1.2 s busy, 0.56 s with them parked; the drawing itself 4x).
// Moved out of the window it keeps its size, so fitting it and the size its session gets are as before; shown
// again, xterm draws it whole once.

const AWAY = 'translateX(-200vw)'

/** Moves a terminal's element out of the window (away) or back. */
export function park(el: { style: { transform: string } }, away: boolean) {
  el.style.transform = away ? AWAY : ''
}

// 2026-11-29, owner: download the open file with its own name, and see an .html file in the browser without
// downloading and opening it by hand.

/** A page the browser shows: .html or .htm. */
export const isPage = (path: string) => /\.html?$/i.test(path)


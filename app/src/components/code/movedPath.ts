/** Where a path is after `from` moved to `to`: itself, or a file inside a moved folder; null when it didn't move. */
export function movedPath(path: string, from: string, to: string): string | null {
  if (path === from) return to
  return path.startsWith(from + '/') ? to + path.slice(from.length) : null
}

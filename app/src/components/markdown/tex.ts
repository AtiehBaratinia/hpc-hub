// LaTeX math as agents and people write it, made into what remark-math reads, line for line (Split's scroll
// in step counts on the lines staying where they are):
//   \( … \)  inside a line (Codex)              becomes $…$
//   \[ … \]  on lines of its own or inside one   becomes $$…$$
//   $…$      only as Pandoc reads it, so "$5 and $10" and "echo $HOME" stay text: every other $ is escaped
// Code (fenced, indented four spaces, and `spans`) is never touched.

const FENCE = /^ {0,3}(`{3,}|~{3,})/
const ITEM = /^ {0,3}([-*+]|\d{1,9}[.)])(\s|$)/

// the pieces of a run of prose, the first that fits wins: a code span, display math, inline math, $$…$$, an
// escaped $, Pandoc's $…$ (no space inside next to the $, no digit or $ right after it), any other $
const PIECE = new RegExp([
  /(`+)[^`][\s\S]*?(?<!`)\1(?!`)/.source,
  /\\\[([\s\S]+?)\\\]/.source,
  /\\\((.+?)\\\)/.source,
  /\$\$[\s\S]+?\$\$/.source,
  /\\\$/.source,
  /(?<![\\$\w])\$(?=[^\s$])[^$\n]*?[^\s\\$]\$(?![\w$])/.source,
  /\$/.source,
].join('|'), 'g')

function prose(text: string): string {
  return text.replace(PIECE, (all: string, ticks: string | undefined, display: string | undefined,
    inline: string | undefined) => {
    if (ticks) return all
    if (display !== undefined) return display.trim() ? `$$${display}$$` : all
    if (inline !== undefined) return inline.trim() ? `$${inline.trim()}$` : all
    if (all === '$') return '\\$'
    return all  // $$…$$, \$ and $…$ stay as they are
  })
}

const indent = (line: string) => /^[ \t]*/.exec(line)![0].replace(/\t/g, '    ').length

/** Markdown with its math in remark-math's $ and $$, and every $ that isn't math escaped. */
export function texDelims(md: string): string {
  if (!md.includes('$') && !md.includes('\\(') && !md.includes('\\[')) return md
  const out: string[] = []
  let run: string[] = []
  let fence = ''        // the open fence (``` or ~~~, as long as it was written), '' outside one
  let indented = false  // in a block of code indented by four spaces
  let list = false      // in a list, where four spaces are the item's text, not code
  let blank = true      // the line before was empty (or there was none)
  const flush = () => { if (run.length) out.push(prose(run.join('\n'))); run = [] }
  const code = (line: string) => { flush(); out.push(line) }
  for (const line of md.split('\n')) {
    const f = FENCE.exec(line)?.[1]
    const empty = !line.trim()
    if (fence) {
      code(line)
      if (f && f[0] === fence[0] && f.length >= fence.length && !line.trim().slice(f.length).trim()) fence = ''
    } else if (f) {
      fence = f
      code(line)
    } else if ((indented || (blank && !list)) && !empty && indent(line) >= 4) {
      indented = true
      code(line)
    } else if (indented && empty) {
      code(line)
    } else {
      indented = false
      if (ITEM.test(line)) list = true
      else if (!empty && blank && indent(line) < 2) list = false
      run.push(line)
    }
    blank = empty
  }
  flush()
  return out.join('\n')
}

// What each row of the Tools sheet says. Short plain sentences.
import type { AgentTool, Research } from '../../types/research'

export type Dot = 'ok' | 'warn' | 'off'
/** text, then strong in bold, then after */
export type Line = { dot: Dot; text: string; strong?: string; after?: string }

const chats = (n: number) => (n ? ` · ${n} chat${n === 1 ? '' : 's'}` : '')

export function ghLine(g: Research['gh']): Line {
  if (!g.installed) return { dot: 'off', text: 'Not installed. Agents use gh to work with GitHub.' }
  if (!g.signed_in) return { dot: 'warn', text: `Installed${g.version ? ` (gh ${g.version})` : ''} · Not signed in` }
  const v = g.version ? ` · gh ${g.version}` : ''
  return g.user ? { dot: 'ok', text: 'Signed in as ', strong: `@${g.user}`, after: v } : { dot: 'ok', text: `Signed in${v}` }
}

export function gitLine(g: Research['git']): Line {
  if (!g.installed) return { dot: 'off', text: 'git is not on this cluster' }
  if (g.name && g.email) return { dot: 'ok', text: '', strong: g.name, after: ` · ${g.email}` }
  if (g.name) return { dot: 'warn', text: `${g.name} · No email. Commits need both.` }
  if (g.email) return { dot: 'warn', text: `${g.email} · No name. Commits need both.` }
  return { dot: 'warn', text: 'Not set. Commits need a name and email.' }
}

export function leanLine(l: Research['lean']): Line {
  if (!l.installed) return { dot: 'off', text: 'Not installed' }
  const lean = l.version ? `Lean ${l.version}` : 'No Lean version yet'
  return { dot: 'ok', text: l.elan ? `${lean} with elan ${l.elan}` : lean }
}

export function uvLine(u: Research['uv']): Line {
  if (!u.installed) return { dot: 'off', text: 'Not installed' }
  return { dot: 'ok', text: `${u.version ? `uv ${u.version}` : 'Installed'} · fast Python packages and environments` }
}

export function condaLine(c: Research['conda']): Line {
  const parts = [...c.found.map((f) => (c.home && f.startsWith('micromamba') ? `${f} in your home` : f))]
  if (!c.found.length && c.home) parts.push(`${c.home} in your home`)
  if (c.modules.length) parts.push(`${c.modules.join(', ')} module`)
  return parts.length ? { dot: 'ok', text: parts.join(' · ') } : { dot: 'off', text: 'Not found' }
}

export function agentLine(a: AgentTool): Line {
  const v = a.version ? ` · ${a.version}` : ''
  if (!a.installed) return { dot: 'off', text: `Not installed${a.chats ? ` · ${a.chats} chats kept` : ''}` }
  if (!a.signed_in) return { dot: 'warn', text: `Installed${a.version ? ` ${a.version}` : ''} · Not signed in${chats(a.chats)}` }
  return { dot: 'ok', text: `Signed in${v}${chats(a.chats)}` }
}

/** "Checked just now", "Checked 5 min ago". */
export function checkedWords(checked: number, now = Date.now() / 1000): string {
  const min = Math.floor((now - checked) / 60)
  if (min < 1) return 'Checked on the login node just now.'
  if (min < 60) return `Checked on the login node ${min} min ago.`
  return `Checked on the login node ${Math.floor(min / 60)} h ago.`
}

// github.com's page for a new fine-grained token: you pick the repositories, the permissions and when it expires
export const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new'
export const looksLikeToken = (t: string) => /^(github_pat_|ghp_)\w{20,250}$/.test(t.trim())

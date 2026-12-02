import { describe, expect, it } from 'vitest'

import type { AgentTool } from '../../types/research'
import { agentLine, checkedWords, condaLine, ghLine, gitLine, leanLine, uvLine } from './words'

const gh = { installed: true, path: '/home/jdoe/.local/bin/gh', version: '2.96.0', signed_in: true, user: 'jdoe',
  host: 'github.com' }
const agent = (over: Partial<AgentTool>): AgentTool => ({ id: 'claude', name: 'Claude', command: 'claude',
  installed: true, native: true, version: '2.1.333', signed_in: true, chats: 128, can_uninstall: true,
  can_sign_out: true, layout: { program: [], signin: [], chats: '~/.claude/projects', stays: '', logout: '' },
  ...over })

describe('what the Tools rows say', () => {
  it('says who is signed in to GitHub', () => {
    expect(ghLine(gh)).toEqual({ dot: 'ok', text: 'Signed in as ', strong: '@jdoe', after: ' · gh 2.96.0' })
    expect(ghLine({ ...gh, signed_in: false, user: '' })).toEqual({ dot: 'warn',
      text: 'Installed (gh 2.96.0) · Not signed in' })
    expect(ghLine({ ...gh, installed: false }).dot).toBe('off')
  })

  it('asks for both a git name and email', () => {
    expect(gitLine({ name: 'Jane Doe', email: 'j@example.org', installed: true }))
      .toEqual({ dot: 'ok', text: '', strong: 'Jane Doe', after: ' · j@example.org' })
    expect(gitLine({ name: 'Jane Doe', email: '', installed: true }).text).toBe('Jane Doe · No email. Commits need both.')
    expect(gitLine({ name: '', email: '', installed: true }).text).toBe('Not set. Commits need a name and email.')
  })

  it('names versions', () => {
    expect(leanLine({ installed: true, version: '4.36.0', elan: '4.2.4', toolchain: '' }).text)
      .toBe('Lean 4.36.0 with elan 4.2.4')
    expect(uvLine({ installed: true, version: '0.11.4' }).text).toBe('uv 0.11.4 · fast Python packages and environments')
    expect(condaLine({ found: ['micromamba 2.8.1'], home: '~/micromamba', modules: ['Miniforge3'] }).text)
      .toBe('micromamba 2.8.1 in your home · Miniforge3 module')
    expect(condaLine({ found: [], home: '', modules: [] })).toEqual({ dot: 'off', text: 'Not found' })
  })

  it('says each agent\'s state and its chats', () => {
    expect(agentLine(agent({}))).toEqual({ dot: 'ok', text: 'Signed in · 2.1.333 · 128 chats' })
    expect(agentLine(agent({ signed_in: false, chats: 1 })).text).toBe('Installed 2.1.333 · Not signed in · 1 chat')
    expect(agentLine(agent({ installed: false, chats: 4 })).text).toBe('Not installed · 4 chats kept')
  })

  it('uses no long dashes', () => {
    const all = [ghLine(gh), gitLine({ name: '', email: '', installed: true }), agentLine(agent({ installed: false })),
      checkedWords(0, 7200)].map((l) => JSON.stringify(l)).join(' ')
    expect(all).not.toMatch(/[–—]/)
  })

  it('says when it last looked', () => {
    expect(checkedWords(1000, 1030)).toBe('Checked on the login node just now.')
    expect(checkedWords(1000, 1000 + 5 * 60)).toBe('Checked on the login node 5 min ago.')
  })
})

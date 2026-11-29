// The agents whose tabs have a Chat view (Chat | Terminal), told by the tab's tmux name, and what differs between
// their chats. The server reads each agent's own chat file and screen into the same events and screen
// (hpc_hub/agents/chat_agents.py, which says how to add an agent there); here it needs only an entry below.
import { AGY_COMMANDS, COMMANDS, CODEX_COMMANDS, CURSOR_COMMANDS, type Command } from './model'

export type ChatAgent = {
  id: string
  prefix: string  // the start of its tabs' tmux names, as in chat_agents.py
  name: string  // what the view calls it: "Message ChatGPT", "ChatGPT is working"
  controls: boolean  // Claude's Model, Effort and permission mode switches at the top
  commands: Command[]  // the / menu
  waiting: string  // before its chat file is there
  ready?: string  // instead, once its input box is up: an agent that writes its file from your first message on
}

export const CHAT_AGENTS: ChatAgent[] = [
  { id: 'claude', prefix: 'hpchub-claude-', name: 'Claude', controls: true, commands: COMMANDS,
    waiting: 'Waiting for Claude to start…' },
  { id: 'codex', prefix: 'hpchub-codex-', name: 'ChatGPT', controls: false, commands: CODEX_COMMANDS,
    waiting: 'Waiting for ChatGPT to start…',
    ready: 'Write to ChatGPT below: the chat shows here from your first message.' },
  // a tab started before HPC Hub gave agy its log (hpchub-agy-<job>-<time>): the view says it can't follow it
  { id: 'agy', prefix: 'hpchub-agy-', name: 'Antigravity', controls: false, commands: AGY_COMMANDS,
    waiting: 'Waiting for Antigravity to start…',
    ready: 'Write to Antigravity below: the chat shows here from your first message.' },
  { id: 'cursor', prefix: 'hpchub-cursor-', name: 'Cursor', controls: false, commands: CURSOR_COMMANDS,
    waiting: 'Waiting for Cursor to start…',
    ready: 'Write to Cursor below: the chat shows here from your first message.' },
]

/** The agent of a tab with a Chat view; null for any other tab. */
export const chatAgentOf = (session: string): ChatAgent | null =>
  CHAT_AGENTS.find((a) => session.startsWith(a.prefix)) ?? null

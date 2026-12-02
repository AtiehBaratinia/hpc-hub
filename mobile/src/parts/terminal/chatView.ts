// Which open tabs the phone shows: those with a Chat view (Claude, ChatGPT, Antigravity, Cursor, started by HPC Hub).
// The phone has no terminal, so other sessions (a shell, VS Code, Ask all) are listed but open on the computer.
import { chatAgentOf } from '@shared/components/chat/agents'
import type { Tab } from '@shared/components/terminals/tabs'

/** The tab's agent when it has a Chat view (a session on a cluster), else null. */
export const chatAgent = (tab: Pick<Tab, 'cluster' | 'session'>) => tab.cluster !== '' ? chatAgentOf(tab.session) : null

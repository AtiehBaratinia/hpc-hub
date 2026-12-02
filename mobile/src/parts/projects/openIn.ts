// Where a folder opens, for a project's or a paper's sheet: Code, Files and Terminal open their screens here; VS Code,
// the agents and Ask all open on the Agents screen with the folder: go('agents', { cluster, folder, start }), where
// start is the desktop's open key (agent:claude, ask, vscode:browser). Anything that needs the cluster connects first.
import { FileCode, FolderOpen, Globe } from 'lucide-react'

import { agentIcon } from '@shared/components/agents/AgentIcon'
import { whenConnected } from '@shared/components/tools/run'
import { t } from '@shared/i18n'
import { useGo } from '@shared/nav'
import type { SheetAction } from '../../ui'

/** prepare: runs once connected and answers the folder to use (a project's path with ~ expanded). */
export type OpenTarget = { cluster: string; clusterName: string; folder: string; prepare?: () => Promise<string> }

export function useOpenIn() {
  const go = useGo()
  return (target: OpenTarget, failed: (text: string) => void): SheetAction[] => {
    const where = async () => {
      await whenConnected(target.cluster, target.clusterName)
      return target.prepare ? target.prepare() : target.folder
    }
    const then = (to: (folder: string) => void) => () => where().then(to).catch((e: Error) => failed(e.message))
    const start = (key: string) => then((folder) => go('agents', { cluster: target.cluster, folder, start: key }))
    return [
      { label: t('phone.projects.openIn.code'), icon: FileCode,
        onPick: then((folder) => go('code', { cluster: target.cluster, folder })) },
      { label: t('phone.projects.openIn.files'), icon: FolderOpen,
        onPick: then((path) => go('files', { cluster: target.cluster, path })) },
      { label: t('phone.projects.openIn.vsCode'), icon: Globe, onPick: start('vscode:browser') },
      { label: 'Claude', icon: agentIcon('claude'), onPick: start('agent:claude') },
      { label: 'ChatGPT', icon: agentIcon('codex'), onPick: start('agent:codex') },
      { label: 'Antigravity', icon: agentIcon('agy'), onPick: start('agent:agy') },
      { label: 'Cursor', icon: agentIcon('cursor'), onPick: start('agent:cursor') },
    ]
  }
}

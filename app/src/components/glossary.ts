import type { TextKey } from '../i18n'

/** Each word: the key of the word as shown, and of its explanation. */
export const GLOSSARY = {
  node: ['app.glossary.node', 'app.glossary.nodeTip'],
  'login node': ['app.glossary.loginNode', 'app.glossary.loginNodeTip'],
  queue: ['app.glossary.queue', 'app.glossary.queueTip'],
  priority: ['app.glossary.priority', 'app.glossary.priorityTip'],
  group: ['app.glossary.group', 'app.glossary.groupTip'],
  su: ['app.glossary.su', 'app.glossary.suTip'],
  'core hours': ['app.glossary.coreHours', 'app.glossary.coreHoursTip'],
  job: ['app.glossary.job', 'app.glossary.jobTip'],
  session: ['app.glossary.session', 'app.glossary.sessionTip'],
  globus: ['app.glossary.globus', 'app.glossary.globusTip'],
} as const satisfies Record<string, readonly [TextKey, TextKey]>

export type TermName = keyof typeof GLOSSARY

import { t, tn } from '../../../i18n'

const LOG = /\.(out|err|log)$/i

export const isLog = (path: string) => LOG.test(path)

export const lineCount = (text: string) => text.split('\n').length

/** a, b and c */
export const andList = (names: string[]) =>
  names.length === 1 ? names[0] : t('code.text.andList', { names: names.slice(0, -1).join(', '), last: names[names.length - 1] })

export const linesLabel = (from: number, to: number) => (to > from ? t('code.text.lines', { from, to }) : String(from))

export const parentDir = (path: string) => path.replace(/\/[^/]*$/, '') || '/'

export const terminalCount = (n: number) => (n ? tn('code.text.terminals', n) : t('code.text.terminal'))

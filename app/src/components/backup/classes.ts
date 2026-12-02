import { t, type TextKey } from '../../i18n'
import type { FileClass } from '../../types/backup'

const CLASS: Record<FileClass, TextKey> = {
  results: 'clusters.backup.classes.results', code: 'clusters.backup.classes.code',
  writing: 'clusters.backup.classes.writing', inputs: 'clusters.backup.classes.inputs',
  logs: 'clusters.backup.classes.logs', regen: 'clusters.backup.classes.remake',
  checkpoint: 'clusters.backup.classes.remake', unsure: 'clusters.backup.classes.unsure',
}

/** The words for a kind of file: "Results", "Can be made again". */
export const classWord = (kind: FileClass) => t(CLASS[kind])

/** Kinds of files that can be made again: the first to leave out when project is short of space. */
export const REMAKE: FileClass[] = ['regen', 'checkpoint']

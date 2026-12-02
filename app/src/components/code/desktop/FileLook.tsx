import { t } from '../../../i18n'
import { isDirty, type OpenFile } from '../store'
import type { Look } from './StatusLine'

const ITEM = 'shrink-0 whitespace-nowrap'
const DETAIL = `${ITEM} @max-[620px]:hidden`  // on a narrow editor the details hide first

export function FileLook({ file, look, page = false }: { file: OpenFile; look: Look; page?: boolean }) {
  const dirty = isDirty(file)
  const state = file.error ? '' : !file.writable ? (file.readonlyReason || t('code.fileLook.readOnly'))
    : dirty ? t('code.fileLook.notSaved') : t('code.fileLook.saved')
  if (page) {
    return (
      <>
        {look.lang && <span className={ITEM}>{look.lang}</span>}
        <span className={`${ITEM} ${dirty ? 'font-semibold text-text' : ''}`}>{state}</span>
      </>
    )
  }
  return (
    <>
      {look.selected > 0 && <span className={DETAIL}>{t('code.fileLook.selected', { n: look.selected })}</span>}
      <span className={`${ITEM} tnum`}>{t('code.fileLook.lineColumn', { line: look.line, col: look.col })}</span>
      <span className={DETAIL}>{look.indent}</span>
      <span className={DETAIL}>{file.eol === 'crlf' ? 'CRLF' : 'LF'}</span>
      <span className={DETAIL}>{file.lossy ? t('code.fileLook.notUtf8') : 'UTF-8'}</span>
      {look.lang && <span className={`${ITEM} @max-[460px]:hidden`}>{look.lang}</span>}
      <span className={`${ITEM} ${dirty ? 'font-semibold text-text' : ''}`}>{state}</span>
    </>
  )
}

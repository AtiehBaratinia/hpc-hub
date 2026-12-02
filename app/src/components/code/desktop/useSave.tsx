import type { ReactNode } from 'react'

import { t } from '../../../i18n'
import { call } from '../../../rpc'
import type { OpenedFile } from '../../../types/code'
import { AlertDialog } from '../../ui/AlertDialog'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { useToast } from '../../useToast'
import { getFile, isDirty, reloadFile, replaceText, saveFile, type OpenFile } from '../store'
import { CompareDialog } from './Compare'

/** Saving the current file, and what to do when the cluster's copy changed under it. */
export function useSave({ current, name, dropBanner, setDialog, close }: {
  current: string | null; name: (cluster: string) => string; dropBanner: (key: string) => void
  setDialog: (d: ReactNode) => void; close: () => void
}) {
  const toast = useToast()

  async function save(force = false): Promise<boolean> {
    const f = current ? getFile(current) : null
    if (!f || (!isDirty(f) && !force)) return true
    const r = await saveFile(f.key, force)
    if (r.saved) { dropBanner(f.key); return true }
    if (r.conflict) conflict(f)
    else toast(t('code.save.couldNotSave', { name: f.name, error: r.error }), { kind: 'error' })
    return false
  }

  const compare = async (f: OpenFile, after: 'merge' | 'keep') => {
    try {
      const theirs = await call<OpenedFile>('code.open', { cluster: f.cluster, path: f.path })
      const mine = f.text
      setDialog(<CompareDialog title={t('code.save.compareTitle', { name: f.name })} path={f.path} base={theirs.text}
        mine={mine} note={t('code.save.compareNote')}
        useLabel={after === 'merge' ? t('code.save.useThis') : t('code.save.useThisAndSave')} onClose={close}
        onUse={async (text) => {
          await reloadFile(f.key)         // the cluster's version becomes the base…
          replaceText(f.key, text)        // …and your picked changes go on top
          dropBanner(f.key)
          if (after === 'keep') await save()
        }} />)
    } catch (e) {
      toast(t('code.save.couldNotRead', { name: f.name, error: (e as Error).message }), { kind: 'error' })
    }
  }

  const takeTheirs = (f: OpenFile) => setDialog(
    <AlertDialog title={t('code.save.throwAway', { name: f.name })} keep={t('code.save.keepEditing')}
      act={t('code.save.useTheirs', { cluster: name(f.cluster) })}
      onClose={close} onAct={() => { close(); void reloadFile(f.key); dropBanner(f.key) }}>
      {t('code.save.backTo', { cluster: name(f.cluster) })}</AlertDialog>)

  function conflict(f: OpenFile) {
    setDialog(
      <Dialog title={t('code.save.changedOn', { name: f.name, cluster: name(f.cluster) })} onClose={close} width={460}
        actions={<>
          <Button onClick={() => { close(); void compare(f, 'keep') }}>{t('code.save.compare')}</Button>
          <Button onClick={() => takeTheirs(f)}>{t('code.save.useTheirs', { cluster: name(f.cluster) })}</Button>
          <Button onClick={() => { close(); void save(true) }}>{t('code.save.saveMine')}</Button>
        </>}>
        <p className="text-dim">{t('code.save.conflictNote')}</p>
      </Dialog>)
  }

  return { save, compare, takeTheirs }
}

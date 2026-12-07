import { useEffect, useRef, useState } from 'react'

import { useEvent } from '../../hooks'
import { t } from '../../i18n'
import { call } from '../../rpc'
import type { Transfer } from '../../types/files'
import { noted } from '../report/recent'
import { useToast } from '../useToast'

export function useTransfers(onFinished: (t: Transfer) => void) {
  const toast = useToast()
  const [items, setItems] = useState<Transfer[]>([])
  const known = useRef(new Map<string, boolean>())  // id: finished, to tell when one just ended

  useEffect(() => {
    call<Transfer[]>('files.transfers').then((all) => {
      all.forEach((x) => known.current.set(x.id, x.finished))
      setItems((now) => [...now, ...all.filter((a) => !now.some((x) => x.id === a.id))])
    }).catch(noted('Could not list the transfers'))
  }, [])

  useEvent<Transfer>('transfer', (got) => {
    const was = known.current.get(got.id)
    known.current.set(got.id, got.finished)
    setItems((now) => now.some((x) => x.id === got.id) ? now.map((x) => x.id === got.id ? got : x) : [got, ...now])
    if (got.finished && !was) onFinished(got)
  })

  const x = (it: Transfer) => {
    if (it.finished) setItems((now) => now.filter((i) => i.id !== it.id))
    call('files.cancel_transfer', { id: it.id })
      .catch((e: Error) => toast(t('code.files.transfer.cancelFailed', { error: e.message })))
  }
  return { items, x }
}

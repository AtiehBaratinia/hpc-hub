import { RotateCw } from 'lucide-react'
import { useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { GlobusCluster } from '../../types/globus'
import { shortName } from '../clusters/loginCopy'
import { Row } from '../e/Row'
import { useToast } from '../useToast'

// Restarting picks up every folder you have on the cluster now
export function RestartRow({ cluster: c }: { cluster: GlobusCluster }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const restart = () => {
    if (busy) return
    setBusy(true)
    toast(t('clusters.globus.restart.restarting', { cluster: shortName(c) }))
    call('globus.start_personal', { cluster: c.id, restart: true })
      .then(() => toast(t('clusters.globus.restart.running', { cluster: shortName(c) })))
      .catch((e: Error) => toast(t('clusters.globus.restart.couldNotRestart', { error: e.message })))
      .finally(() => setBusy(false))
  }
  const label = busy ? 'clusters.globus.restart.restartingOn' : 'clusters.globus.restart.restartOn'
  return <Row icon={RotateCw} label={t(label, { cluster: shortName(c) })} onPress={restart} />
}

import { Sparkles } from 'lucide-react'

import { t, tx } from '../../../../i18n'
import { Button } from '../../../ui/Button'
import { Spinner } from '../../../ui/Spinner'
import { Seconds } from '../ui/Seconds'
import type { Assist } from '../useAssist'

export function WriteButton({ assist }: { assist: Assist }) {
  const job = assist.running('write')
  const waiting = assist.waitingFor === 'write'
  return (
    <Button onClick={assist.write} disabled={!!job || waiting || !assist.choice}
      title={t('latex.history.writeButton.title')}>
      {job ? <><Spinner size={14} /> {tx('latex.history.writeButton.writing', { seconds: <Seconds from={job.started} /> })}</>
        : waiting ? <><Spinner size={14} /> {t('latex.history.writeButton.waiting')}</> : <><Sparkles size={15} /> {t('latex.history.writeButton.write')}</>}
    </Button>
  )
}

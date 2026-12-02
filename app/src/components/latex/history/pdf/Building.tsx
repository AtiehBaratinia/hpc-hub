import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../../../i18n'

export function Building({ what, clusterName, started }: { what: string; clusterName: string; started: number }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])
  return (
    <div className="flex flex-col items-center gap-2 text-dim">
      <Loader2 size={22} className="animate-spin" />
      <span>{started ? t('latex.history.building.building', { what, cluster: clusterName, s: Math.floor((Date.now() - started) / 1000) })
        : t('latex.history.building.waiting')}</span>
      <span className="text-xs">{t('latex.history.building.kept')}</span>
    </div>
  )
}

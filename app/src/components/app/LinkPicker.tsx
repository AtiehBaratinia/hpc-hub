import { Check, Copy, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { List } from '../ui/List'
import { Row } from '../ui/Row'
import { useToast } from '../useToast'
import { copyText } from './clipboard'
import { openIn, setAsk } from './openLink'
import type { Profiles } from './types'

const short = (url: string) => url.length < 90 ? url : url.slice(0, 87) + '…'

export function LinkPicker() {
  const toast = useToast()
  const [shown, setShown] = useState<{ url: string; found: Profiles } | null>(null)
  const [picked, setPicked] = useState('')
  useEffect(() => {
    setAsk((url, found) => {
      setPicked(found.profiles.find((p) => p.name.toLowerCase() === found.default.toLowerCase())?.name ?? '')
      setShown({ url, found })
    })
    return () => setAsk(null)
  }, [])
  if (!shown) return null
  const close = () => setShown(null)
  const go = (profile = picked) => {
    close()
    openIn(shown.url, profile).catch((e: Error) => toast(t('app.linkPicker.couldNotOpen', { error: e.message })))
  }
  const copy = () => {
    close()
    copyText(shown.url).then(() => toast(t('app.linkPicker.copied')), () => toast(t('common.couldNotCopy')))
  }
  const options: [string, string][] = [['', t('app.links.system')],
    ...shown.found.profiles.map((p): [string, string] => [p.name, t('app.links.chrome', { profile: p.name })])]
  return (
    <Dialog title={t('app.linkPicker.title')} onClose={close} width={460}
      actions={<>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button onClick={copy}><Copy size={16} />{t('app.linkPicker.copy')}</Button>
        <Button kind="primary" onClick={() => go()} autoFocus><ExternalLink size={16} />{t('common.open')}</Button>
      </>}>
      <p className="mb-4 break-all text-center text-sm text-dim" title={shown.url}>{short(shown.url)}</p>
      <List>
        {options.map(([name, title]) => (
          <button key={name || '-'} onClick={() => setPicked(name)} onDoubleClick={() => go(name)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(name) } }}
            role="radio" aria-checked={picked === name} className="block w-full text-left">
            <Row title={title} onClick={() => {}}
              suffix={picked === name ? <Check size={20} className="text-accent-text" /> : <span className="w-[18px]" />} />
          </button>
        ))}
      </List>
    </Dialog>
  )
}

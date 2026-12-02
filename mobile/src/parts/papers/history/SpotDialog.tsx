// Ask about the line in the editor, or note it: the desktop's floating SpotCard as a window. Its answers show here.
import { useState } from 'react'

import { Thread } from '@shared/components/latex/history/ask/Thread'
import type { Go } from '@shared/components/latex/history/go'
import type { CardSpot } from '@shared/components/latex/history/notes/SpotCard'
import type { Assist } from '@shared/components/latex/history/useAssist'
import { t } from '@shared/i18n'
import { Button, Dialog } from '../../../ui'
import { AskBox } from './AskBox'

export function SpotDialog({ spot, assist, go, onClose }: { spot: CardSpot; assist: Assist; go: Go; onClose: () => void }) {
  const [text, setText] = useState('')
  const [asking, setAsking] = useState(true)
  const jobs = assist.jobs.filter((j) => j.ask?.scope === 'card' && j.ask.anchor === spot.id)
  const save = async () => { if (text.trim() && await assist.addNote(text.trim(), spot.place)) onClose() }
  return (
    <Dialog title={spot.mode === 'note' ? t('phone.history.spot.noteOn', { title: spot.title })
      : t('phone.history.spot.askAbout', { title: spot.title })} width={560} onClose={onClose}
      actions={spot.mode === 'note' ? <>
        <Button className="flex-1" onClick={onClose}>{t('common.cancel')}</Button>
        <Button kind="primary" className="flex-1" disabled={!text.trim()} onClick={() => void save()}>{t('phone.history.spot.addNote')}</Button>
      </> : undefined}>
      {spot.mode === 'note' ? (
        <div className="px-5">
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label={t('phone.history.spot.note')}
            placeholder={t('phone.history.notes.placeholder')}
            className="block w-full resize-none rounded-lg bg-soft px-3 py-2 outline-none placeholder:text-faint focus:ring-1 focus:ring-accent" />
          <p className="mt-2 text-xs text-dim">{t('phone.history.spot.kept')}</p>
        </div>
      ) : (
        <div className="px-3">
          {jobs.map((j) => <Thread key={j.id} job={j} go={go} here={spot.here} className="my-2.5"
            onNote={(note) => void assist.addNote(note, spot.place)} onMore={() => setAsking(true)}
            onCancel={() => assist.cancel(j.id)} onClose={() => assist.forget(j.id)} />)}
          {asking && <AskBox title={spot.title} choice={assist.choice} onClose={jobs.length ? () => setAsking(false) : onClose}
            onAsk={(question, pick) => {
              assist.ask({ question, about: spot.about, scope: 'card', anchor: spot.id, title: spot.title }, pick ?? undefined)
              setAsking(false)
            }} />}
        </div>
      )}
    </Dialog>
  )
}

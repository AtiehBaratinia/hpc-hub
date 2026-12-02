import { t } from '../../../../i18n'

export function PickHint({ end, onCancel }: { end: 'from' | 'to'; onCancel: () => void }) {
  return <div className="mx-2.5 mb-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-sm">
    {end === 'from' ? t('latex.history.pickHint.from') : t('latex.history.pickHint.to')}{' '}
    <button className="underline" onClick={onCancel}>{t('common.cancel')}</button></div>
}

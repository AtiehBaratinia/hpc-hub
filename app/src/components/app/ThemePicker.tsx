import { Check } from 'lucide-react'

import { t, type TextKey } from '../../i18n'
import { setAppearance, THEMES, type Appearance } from '../../theme'
import { ThemeWindow } from './ThemeWindow'

export type Theme = (typeof THEMES)[number]

const DARK = THEMES.find((t) => t.id === 'dark')!.sample

/** Each theme's name and the line under it, by its id. */
const WORDS: Record<Appearance, [TextKey, TextKey]> = {
  system: ['app.settings.themes.system', 'app.settings.themes.systemNote'],
  light: ['app.settings.themes.light', 'app.settings.themes.lightNote'],
  dark: ['app.settings.themes.dark', 'app.settings.themes.darkNote'],
  charcoal: ['app.settings.themes.charcoal', 'app.settings.themes.charcoalNote'],
  daylight: ['app.settings.themes.daylight', 'app.settings.themes.daylightNote'],
  frost: ['app.settings.themes.frost', 'app.settings.themes.frostNote'],
  dusk: ['app.settings.themes.dusk', 'app.settings.themes.duskNote'],
  sand: ['app.settings.themes.sand', 'app.settings.themes.sandNote'],
}

export function ThemePicker({ value, onChange }: { value: Appearance; onChange: (a: Appearance) => void }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-x-3 gap-y-4">
      {THEMES.map((th) => {
        const on = value === th.id
        const [label, note] = WORDS[th.id]
        return (
          <button key={th.id} type="button" aria-pressed={on} title={t(note)}
            onClick={() => { setAppearance(th.id); onChange(th.id) }} className="group flex flex-col gap-2 text-left">
            <span className={`relative block aspect-[16/10] w-full overflow-hidden rounded-lg ${on
              ? 'outline-2 outline-offset-2 outline-accent' : 'outline-1 outline-line-strong group-hover:outline-dim'}`}>
              <ThemeWindow colors={th.sample} />
              {th.id === 'system'
                && <ThemeWindow colors={DARK} className="[clip-path:polygon(100%_0,100%_100%,0_100%)]" />}
            </span>
            <span className="flex items-center gap-1.5 text-sm font-medium">
              {t(label)}{on && <Check size={14} aria-label={t('app.settings.themes.chosen')} className="shrink-0" />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

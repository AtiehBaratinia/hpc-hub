import type { ReactNode } from 'react'

import { t } from '../i18n'
import { GLOSSARY, type TermName } from './glossary'

/** A word with its explanation on hover. children: the word as shown (defaults to the glossary's word). */
export function Term({ name, children }: { name: TermName; children?: ReactNode }) {
  return (
    <span title={t(GLOSSARY[name][1])} className="cursor-help underline decoration-dotted decoration-1 underline-offset-2">
      {children ?? t(GLOSSARY[name][0])}</span>
  )
}

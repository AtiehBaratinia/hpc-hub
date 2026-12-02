// ChatGPT's Model and Effort menus, like Claude's (2026-12-01, the owner: "why is ChatGPT not like this"). The list is
// Codex's own (~/.codex/models_cache.json, chat.codex_models); one /model line changes both and no menu opens.

export type CodexModel = { slug: string; name: string; note: string; default: string; efforts: { value: string; note: string }[] }

const LEVELS: Record<string, string> = { minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high',
  max: 'Max', ultra: 'Ultra' }

/** The model the footer names ("GPT-6.2-Astra"), as its slug in the list; '' when the list doesn't have it. */
export function codexSlug(list: CodexModel[], shown: string | undefined): string {
  const low = (shown ?? '').trim().toLowerCase()
  if (!low) return ''
  return list.find((m) => m.name.toLowerCase() === low || m.slug.toLowerCase() === low)?.slug ?? ''
}

/** The level as the footer says it ("extra high") to the value /model takes ("xhigh"). */
export function effortValue(shown: string | undefined): string {
  const low = (shown ?? '').trim().toLowerCase()
  return low === 'extra high' ? 'xhigh' : low
}

export const modelChoices = (list: CodexModel[]) => list.map((m) => ({ value: m.slug, label: m.name, note: m.note }))

export const effortChoices = (m: CodexModel | undefined) =>
  (m?.efforts ?? []).map((e) => ({ value: e.value, label: LEVELS[e.value] ?? e.value, note: e.note }))

/** Picking a model keeps the level when that model has it, else takes the model's own default. */
export function modelLine(m: CodexModel, effort: string): string {
  const keep = m.efforts.some((e) => e.value === effort) ? effort : m.default
  return keep ? `/model ${m.slug} --reasoning=${keep}` : `/model ${m.slug}`
}

export const effortLine = (effort: string) => `/model --reasoning=${effort}`

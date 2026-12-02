import { t, tn } from '../../i18n'
import type { Billing } from '../../types/clusters'
import { n } from './format'

const num = (v: number) => (v >= 10 ? n(Math.round(v)) : String(Math.round(v * 100) / 100))

/** The caps of a priority: "4,096 cores, 32 nodes"; "" for none. */
export function capsText(caps: Record<string, number>): string {
  const gpus = Object.entries(caps).filter(([k]) => k === 'gpu' || k.startsWith('gpu:')).map(([k, v]) => {
    const kind = k.slice(4) || t('clusters.usage.limitsText.anyGpu')
    return v ? t('clusters.usage.limitsText.gpuCount', { n: n(v), kind })
      : t('clusters.usage.limitsText.noGpu', { kind })
  })
  return [caps.cpu !== undefined ? tn('clusters.usage.limitsText.cores', caps.cpu) : '',
    caps.node !== undefined ? tn('clusters.usage.limitsText.nodes', caps.node) : '',
    caps.mem !== undefined ? t('clusters.usage.limitsText.gb', { n: n(caps.mem) }) : '', ...gpus]
    .filter(Boolean).join(', ')
}

/** What an hour costs on a queue, in a few words: the main rate, and what else counts. kind: none (Slurm lists no
 * price), free or rate, for comparing (the words are in the app's language). */
export function costText(b: Billing | null, wholeNodes: boolean, hasGpus = false):
  { value: string; sub: string; kind: 'none' | 'free' | 'rate' } {
  if (!b) return { value: t('clusters.usage.limitsText.notListed'), sub: '', kind: 'none' }
  if (!b.factor) return { value: t('clusters.usage.limitsText.free'), sub: '', kind: 'free' }
  const su = (v: number) => num(v / (b.per_su ?? 1))
  const w = b.weights
  if (wholeNodes && w.node) {
    return { value: t('clusters.usage.limitsText.perNode', { su: su(w.node) }),
      sub: t('clusters.usage.limitsText.howeverLittle'), kind: 'rate' }
  }
  const cpu = w.cpu ?? 0, mem = w.mem ?? 0, gpu = w.gpu ?? 0
  const typed = Object.entries(w).filter(([k, v]) => k.startsWith('gpu:') && v).map(([k, v]) =>
    t('clusters.usage.limitsText.gpuRate', { kind: k.slice(4), su: su(v) }))
  const main = gpu > cpu ? t('clusters.usage.limitsText.perGpuMain', { su: su(gpu) })
    : t('clusters.usage.limitsText.perCoreMain', { su: su(cpu) })
  const perCore = gpu > cpu && cpu ? t('clusters.usage.limitsText.perCore', { su: su(cpu) }) : ''
  const perGb = mem ? t('clusters.usage.limitsText.perGb', { su: su(mem) }) : ''
  const other = perCore && perGb ? t('clusters.usage.limitsText.either', { a: perCore, b: perGb }) : perCore || perGb
  const adds = other && t(b.max === '' ? 'clusters.usage.limitsText.plus' : 'clusters.usage.limitsText.orIfMore',
    { other })
  const gpus = hasGpus && typed.length ? t('clusters.usage.limitsText.gpusAdd', { list: typed.join(', ') }) : ''
  return { value: main, kind: 'rate',
    sub: adds && gpus ? t('clusters.usage.limitsText.twoSentences', { first: adds, second: gpus }) : adds || gpus }
}

/** What a priority does to the SUs: "Free", "Normal", "2x". */
export const factorText = (factor: number) => (!factor ? t('clusters.usage.limitsText.free')
  : factor === 1 ? t('clusters.usage.limitsText.normal') : t('clusters.usage.limitsText.factor', { n: num(factor) }))

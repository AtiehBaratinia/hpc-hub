import { t, type TextKey } from '../../i18n'

const ASKS: Record<string, TextKey> = { scancel: 'clusters.permissions.asks.scancel',
  force_push: 'clusters.permissions.asks.forcePush', discard: 'clusters.permissions.asks.discard' }

export const askLabel = (key: string, label: string) => Object.hasOwn(ASKS, key) ? t(ASKS[key]) : label.replace(/\s*\(.*\)$/, '')

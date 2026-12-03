export type View = 'overview' | 'su' | 'storage' | 'load' | 'limits'
export type OpenView = (cluster: string, view: View, account?: string) => void

const VIEWS: readonly string[] = ['overview', 'su', 'storage', 'load', 'limits'] satisfies View[]
/** The tab Usage opens on: the one asked for (go('usage', { cluster, tab: 'limits' })), else Overview. */
export const viewOf = (tab?: string): View => (tab && VIEWS.includes(tab) ? tab as View : 'overview')

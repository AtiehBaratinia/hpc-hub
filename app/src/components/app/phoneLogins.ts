// What each cluster's saved login would give HPC Hub on a phone. The setup window (PairPhoneDialog) and Settings' Phone
// page both read it, so they say the same thing: a cluster that takes keys gets a key of its own (pairing.make adds
// it over the connection), else the saved password, else only the user name; nothing without a saved login.
import { useEffect, useMemo, useState } from 'react'

import { call } from '../../rpc'
import type { Cluster, Logins, Session } from '../../types/clusters'
import { useClusters } from '../clusters/store'

export type PhoneKind = 'key' | 'password' | 'user' | 'nothing'

export type PhoneLogin = {
  cluster: Cluster
  kind: PhoneKind
  username: string
  password: boolean  // a password is saved here
  ready: boolean  // can go to the phone now: a key is added over the connection, so it must be connected
}

/** One cluster, from its saved logins (null: none, or they could not be read) and its session. */
export function phoneLogin(cluster: Cluster, login: Logins | null, session?: Session): PhoneLogin {
  const username = login?.ssh.username ?? ''
  const password = !!login?.ssh.password
  if (!username) return { cluster, kind: 'nothing', username, password, ready: false }
  const keys = !!cluster.key_login
  return { cluster, username, password, kind: keys ? 'key' : password ? 'password' : 'user',
    ready: !keys || !!session?.connected }
}

/** Every cluster (only: these ids) with what the phone would get, null while the saved logins are read. One
 *  clusters.login call each, as the setup window always did; nothing is sent anywhere. */
export function usePhoneLogins(only?: string[]): PhoneLogin[] | null {
  const { clusters, sessions } = useClusters()
  const [logins, setLogins] = useState<Record<string, Logins | null> | null>(null)
  const ids = clusters?.filter((c) => !only || only.includes(c.id)).map((c) => c.id)
  const key = ids?.join(',')
  // read again when one connects or disconnects: connecting is when a login gets saved
  const connected = ids?.map((id) => (sessions[id]?.connected ? 1 : 0)).join('')

  useEffect(() => {
    if (key === undefined) return
    let live = true
    Promise.all(key.split(',').filter(Boolean).map((id) => call<Logins>('clusters.login', { cluster: id })
      .then((l) => [id, l] as const, () => [id, null] as const)))
      .then((rows) => { if (live) setLogins(Object.fromEntries(rows)) })
    return () => { live = false }
  }, [key, connected])

  return useMemo(() => {
    if (!clusters || !ids || !logins || ids.some((id) => !(id in logins))) return null
    return clusters.filter((c) => ids.includes(c.id)).map((c) => phoneLogin(c, logins[c.id], sessions[c.id]))
  }, [clusters, key, logins, sessions])  // eslint-disable-line react-hooks/exhaustive-deps
}

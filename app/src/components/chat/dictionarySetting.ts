import { useSyncExternalStore } from 'react'

import { call } from '../../rpc'
import { noted } from '../report/recent'

// Settings: Dictionary, "Look up words in chats". Off until you turn it on: a clicked word is looked up online.
let enabled = false
const subscribers = new Set<() => void>()
export const setDictionary = (on: boolean) => { enabled = on; subscribers.forEach((fn) => fn()) }
call<{ dictionary?: boolean }>('preferences.get').then((p) => setDictionary(!!p.dictionary))
  .catch(noted('Could not read the dictionary setting'))
export const useDictionary = () =>
  useSyncExternalStore((fn) => { subscribers.add(fn); return () => subscribers.delete(fn) }, () => enabled)

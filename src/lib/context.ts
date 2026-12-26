import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import type { CoupleStore } from './store'
import type { CoupleState } from './types'

export const StoreContext = createContext<CoupleStore | null>(null)

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreContext fehlt')
  const snapshot = useSyncExternalStore(store.subscribe, store.get)
  return { store, ...snapshot }
}

/** Für Bildschirme, die es nur mit geladenem Stand gibt. */
export function useCouple() {
  const { store, state, ...rest } = useStore()
  const loaded = state as CoupleState
  const me = loaded.members.find((m) => m.user_id === loaded.user_id)!
  const partner = loaded.members.find((m) => m.user_id !== loaded.user_id) ?? null
  return { store, state: loaded, me, partner, ...rest }
}

/** Der heutige Tag. Springt um Mitternacht von selbst weiter. */
export function useToday() {
  const { store, state } = useStore()
  const [, tick] = useState(0)
  useEffect(() => {
    const update = () => tick((n) => n + 1)
    const timer = setInterval(update, 5000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  void state
  return store.today()
}

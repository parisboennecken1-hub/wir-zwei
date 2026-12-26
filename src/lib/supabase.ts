import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost', key || 'fehlt', {
  auth: { detectSessionInUrl: false },
})

export type RpcResult<T> = { data: T; failed: false } | { data: null; failed: 'offline' | 'server' }

/** Ruft eine Datenbank-Funktion auf und unterscheidet "kein Netz" von echten Fehlern. */
export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<RpcResult<T>> {
  try {
    const { data, error, status } = await supabase.rpc(name, args)
    if (!error) return { data: data as T, failed: false }
    return { data: null, failed: status === 0 || status >= 500 ? 'offline' : 'server' }
  } catch {
    return { data: null, failed: 'offline' }
  }
}

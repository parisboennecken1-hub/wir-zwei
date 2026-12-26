import type { Day } from './days'

export type Slot = 1 | 2 | 3
export type Mascot = 'pfirsich' | 'birne'

export type Member = { user_id: string; name: string; mascot: Mascot }
export type Check = {
  user_id: string
  day: Day
  slot: Slot
  exercise_id: string
  done: boolean
  acted_at: string
}
export type Swap = {
  user_id: string
  day: Day
  slot: Slot
  exercise_id: string | null
  acted_at: string
}

/** Antwort von get_state(): alles, was die Oberfläche zeigt. */
export type CoupleState = {
  status: 'ok'
  server_now: string
  user_id: string
  couple: { id: string; timezone: string; version: number }
  members: Member[]
  invite: { code: string; expires_at: string } | null
  plan: { day: Day; slot: Slot; exercise_id: string }[]
  checks: Check[]
  swaps: Swap[]
  joint_days: Day[]
  songs: Song[]
  playlist: { spotify_id: string; created_by: string } | null
}

export type Song = {
  id: string
  title: string
  artist: string
  spotify_id: string | null
  added_by: string
  removed: boolean
}

/** Aktionen, die auch ohne Netz gehen und später gesendet werden. */
export type Action = { id: string; day: Day; slot: Slot; acted_at: string } & (
  | { type: 'check'; done: boolean; started_at: string }
  | { type: 'swap'; exercise_id: string | null }
)

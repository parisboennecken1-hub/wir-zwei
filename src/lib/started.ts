import type { Day } from './days'
import type { Slot } from './types'

/** Merkt sich, wann eine Übung begonnen wurde. Der Tag des Starts zählt, auch über Mitternacht. */
export type Started = { day: Day; slot: Slot; at: string }

/** So lange darf eine über Mitternacht begonnene Übung noch abgeschlossen werden (wie im Server). */
const LIMIT = 3 * 60 * 60 * 1000
const key = (userId: string) => `wir-zwei:gestartet:${userId}`

export function readStarted(userId: string, now: number): Started[] {
  try {
    const all = JSON.parse(localStorage.getItem(key(userId)) ?? '[]') as Started[]
    return all.filter((s) => now - Date.parse(s.at) < LIMIT)
  } catch {
    return []
  }
}

export function writeStarted(userId: string, now: number, day: Day, slot: Slot, at: string | null) {
  const rest = readStarted(userId, now).filter((s) => s.day !== day || s.slot !== slot)
  localStorage.setItem(key(userId), JSON.stringify(at ? [...rest, { day, slot, at }] : rest))
}

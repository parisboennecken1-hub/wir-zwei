import type { Day } from './days'
import type { Action, CoupleState, Slot } from './types'

export type SlotStatus = 'offen' | 'ich' | 'partner' | 'beide'

/** Legt noch nicht gesendete Aktionen über den Serverstand. */
export function applyActions(state: CoupleState, actions: Action[]): CoupleState {
  if (!actions.length) return state
  let { checks, swaps } = state
  const me = state.user_id
  for (const a of actions) {
    const same = (x: { user_id: string; day: Day; slot: Slot }) =>
      x.user_id === me && x.day === a.day && x.slot === a.slot
    if (a.type === 'check') {
      const newest = checks.find(same)
      if (newest && Date.parse(newest.acted_at) > Date.parse(a.acted_at)) continue
      const next = {
        user_id: me,
        day: a.day,
        slot: a.slot,
        done: a.done,
        acted_at: a.acted_at,
        exercise_id: exerciseFor({ ...state, swaps }, a.day, a.slot, me) ?? '',
      }
      checks = [...checks.filter((c) => !same(c)), next]
    } else {
      const newest = swaps.find(same)
      if (newest && Date.parse(newest.acted_at) > Date.parse(a.acted_at)) continue
      const { day, slot, exercise_id, acted_at } = a
      swaps = [...swaps.filter((s) => !same(s)), { user_id: me, day, slot, exercise_id, acted_at }]
    }
  }

  const next = { ...state, checks, swaps }
  // Nur für die berührten Tage neu bestimmen. Ältere Tage kennt allein der Server.
  const joint = new Set(state.joint_days)
  for (const day of new Set(actions.map((a) => a.day))) {
    const both = ([1, 2, 3] as const).some((slot) => slotStatus(next, day, slot) === 'beide')
    if (both) joint.add(day)
    else joint.delete(day)
  }
  return { ...next, joint_days: [...joint].sort() }
}

export function slotStatus(state: CoupleState, day: Day, slot: Slot): SlotStatus {
  const done = state.checks.filter((c) => c.day === day && c.slot === slot && c.done)
  const mine = done.some((c) => c.user_id === state.user_id)
  const partners = done.some((c) => c.user_id !== state.user_id)
  if (mine && partners) return 'beide'
  if (mine) return 'ich'
  return partners ? 'partner' : 'offen'
}

export function plannedExercise(state: CoupleState, day: Day, slot: Slot) {
  return state.plan.find((p) => p.day === day && p.slot === slot)?.exercise_id
}

export function exerciseFor(state: CoupleState, day: Day, slot: Slot, userId: string) {
  const swap = state.swaps.find((s) => s.user_id === userId && s.day === day && s.slot === slot)
  return swap?.exercise_id ?? plannedExercise(state, day, slot)
}

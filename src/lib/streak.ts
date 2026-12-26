import { addDays, mondayOf, type Day } from './days'

export type Streak = {
  /** Gemeinsam geschaffte Tage der laufenden Serie. Schontage zählen nicht mit. */
  length: number
  /** Tage, die der Schontag aufgefangen hat. */
  restDays: Day[]
  /** Ist der Schontag dieser Woche noch frei? */
  restAvailable: boolean
  todayDone: boolean
}

/**
 * Geht von heute rückwärts. Pro Woche (Montag bis Sonntag) darf ein Tag ausfallen.
 * Der heutige Tag ist noch offen und unterbricht deshalb nie etwas.
 */
export function streakOn(today: Day, jointDays: Iterable<Day>): Streak {
  const done = new Set(jointDays)
  const first = [...done].sort()[0]
  const todayDone = done.has(today)
  const restDays: Day[] = []
  let length = todayDone ? 1 : 0
  let pending: Day[] = []

  if (first) {
    const usedWeeks = new Set<Day>()
    for (let day = addDays(today, -1); day >= first; day = addDays(day, -1)) {
      if (done.has(day)) {
        length++
        restDays.push(...pending)
        pending = []
      } else if (!usedWeeks.has(mondayOf(day))) {
        usedWeeks.add(mondayOf(day))
        pending.push(day)
      } else break
    }
  }
  const week = mondayOf(today)
  return {
    length,
    restDays,
    restAvailable: !restDays.some((day) => mondayOf(day) === week),
    todayDone,
  }
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { exercises, slotNames } from '../content/exercises'
import { useCouple, useToday } from '../lib/context'
import { formatDay } from '../lib/days'
import { readStarted } from '../lib/started'
import { streakOn } from '../lib/streak'
import type { Slot } from '../lib/types'
import { exerciseFor, plannedExercise, slotStatus, type SlotStatus } from '../lib/view'
import { Hearts } from '../ui/Hearts'
import { PawIcon, SlidersIcon, SlotIcon } from '../ui/icons'
import { Cat, CatDot, PetCat } from '../ui/Cat'

const slots = [1, 2, 3] as const

function greeting(hour: number) {
  if (hour < 5) return 'Noch wach'
  if (hour < 11) return 'Guten Morgen'
  if (hour < 18) return 'Hallo'
  return 'Guten Abend'
}

export function statusText(status: SlotStatus, partner: string | null) {
  if (status === 'beide') return 'Beide geschafft'
  if (status === 'ich') return partner ? `Du bist fertig, ${partner} noch nicht` : 'Du bist fertig'
  if (status === 'partner') return `${partner} ist fertig, du noch nicht`
  return 'Noch offen'
}

export function Today() {
  const { store, state, me, partner } = useCouple()
  const today = useToday()
  const statuses = slots.map((slot) => slotStatus(state, today, slot))
  const together = statuses.filter((s) => s === 'beide').length
  const streak = streakOn(today, state.joint_days)
  const party = useCelebration(`${state.user_id}:${today}`, statuses)
  const lastTap = useRef<Partial<Record<Slot, number>>>({})
  const hour = Number(
    new Intl.DateTimeFormat('de-DE', { hour: 'numeric', hourCycle: 'h23', timeZone: state.couple.timezone })
      .formatToParts(store.now()).find((p) => p.type === 'hour')?.value,
  )
  const leftOver = readStarted(state.user_id, store.now()).find(
    (s) => s.day < today && !['ich', 'beide'].includes(slotStatus(state, s.day, s.slot)),
  )
  const mineDone = statuses.some((s) => s === 'ich' || s === 'beide')
  const partnerDone = statuses.some((s) => s === 'partner' || s === 'beide')
  const mood = (done: boolean) => (party ? 'jubel' : done ? 'froh' : 'ruhig')

  function toggle(slot: Slot, status: SlotStatus) {
    // Schnelles Doppeltippen soll abhaken und nicht gleich wieder zurücknehmen.
    const now = performance.now()
    if (now - (lastTap.current[slot] ?? -1000) < 600) return
    lastTap.current[slot] = now
    store.setCheck(today, slot, status === 'offen' || status === 'partner')
  }

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold text-soft">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-3xl">{greeting(hour)}, {me.name}</h1>
        </div>
        <Link to="/einstellungen" aria-label="Einstellungen" className="grid size-12 shrink-0 place-items-center rounded-full bg-card"><SlidersIcon /></Link>
      </header>

      <section aria-label="Euer Stand" className="stage relative mt-5">
        <div className="relative flex h-60 items-end justify-center pb-4">
          <PetCat name={me.name} fur={me.mascot} outfit={me.outfit} mood={mood(mineDone)} className={`w-34 ${party ? 'huepfen' : 'wippen'}`} />
          {partner && (
            <PetCat name={partner.name} fur={partner.mascot} outfit={partner.outfit} mood={mood(partnerDone)}
              className={`w-34 ${party ? '-ml-3 huepfen' : `wippen ${together ? '-ml-2' : 'ml-1'}`}`} />
          )}
        </div>
        <Yarn />
        {party && <Hearts />}
        <p role="status" className="absolute inset-x-0 top-4 px-5 text-center text-lg font-extrabold">
          {!partner ? 'Hier ist noch ein Platz frei'
            : together === 3 ? 'Alles zusammen geschafft!'
            : party ? 'Zusammen geschafft!'
            : streak.length > 0
              ? streak.length === 1 ? 'Euer erster Tag in Folge' : `${streak.length} Tage zusammen in Folge`
              : 'Heute kann eure Serie beginnen'}
        </p>
      </section>

      {leftOver && (
        <Link to={`/uebung/${leftOver.day}/${leftOver.slot}`} className="mt-4 block rounded-3xl bg-accent px-5 py-4 font-bold text-on-accent">
          Du hast gestern noch „{exercises.get(exerciseFor(state, leftOver.day, leftOver.slot, state.user_id) ?? '')?.title}“ begonnen. Jetzt abschließen
        </Link>
      )}

      <h2 className="mt-7 mb-3 text-xl">Eure drei für heute</h2>
      {plannedExercise(state, today, 1) ? (
        <ul className="space-y-3">
          {slots.map((slot, i) => {
            const status = statuses[i]
            const id = exerciseFor(state, today, slot, state.user_id)
            const exercise = exercises.get(id ?? '')
            const mine = status === 'ich' || status === 'beide'
            const swapped = id !== plannedExercise(state, today, slot)
            return (
              <li key={slot} className="card flex items-center gap-3 p-4">
                <Link to={`/uebung/${today}/${slot}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sunk"><SlotIcon slot={slot} /></span>
                  <span className="min-w-0">
                    <span className="block font-extrabold leading-snug">{exercise?.title ?? 'Neue Übung'}</span>
                    <span className="block text-sm text-soft">
                      {slotNames[slot]}{exercise && `, ${exercise.minutes} Min.`}{swapped && ' (getauscht)'}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <CatDot fur={me.mascot} done={mine} />
                      {partner && <CatDot fur={partner.mascot} done={status === 'partner' || status === 'beide'} />}
                      <span className="ml-1 text-sm font-bold">{statusText(status, partner?.name ?? null)}</span>
                    </span>
                  </span>
                </Link>
                <button type="button" aria-pressed={mine}
                  aria-label={`${exercise?.title ?? slotNames[slot]} ${mine ? 'zurücknehmen' : 'abhaken'}`}
                  onClick={() => toggle(slot, status)}
                  className={`grid size-14 shrink-0 place-items-center rounded-full border-3 transition-transform active:scale-90 ${mine ? 'border-accent bg-accent text-on-accent' : 'border-soft/50 text-transparent'}`}>
                  <PawIcon />
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="card text-soft">Für heute sind noch keine Übungen geladen. Sobald du wieder Internet hast, sind sie da.</p>
      )}

      {!partner && (
        <Link to="/wir" className="card mt-3 flex items-center gap-4">
          <Cat fur={me.mascot === 'grau' ? 'rot' : 'grau'} className="w-18 shrink-0" />
          <span>
            <span className="block font-extrabold">Zu zweit ist es schöner</span>
            <span className="block text-soft">Lade deinen Lieblingsmenschen ein. Bis dahin kannst du schon allein üben.</span>
          </span>
        </Link>
      )}
    </>
  )
}

/** Feiert jede gemeinsam geschaffte Übung genau einmal pro Gerät. */
function useCelebration(id: string, statuses: SlotStatus[]) {
  const [party, setParty] = useState(false)
  const both = statuses.flatMap((s, i) => (s === 'beide' ? [i + 1] : [])).join('')
  useEffect(() => {
    if (!both) return
    const key = `wir-zwei:gefeiert:${id}`
    const seen = localStorage.getItem(key) ?? ''
    if ([...both].every((slot) => seen.includes(slot))) return
    localStorage.setItem(key, [...new Set(seen + both)].join(''))
    setParty(true)
  }, [id, both])
  useEffect(() => {
    if (!party) return
    const timer = setTimeout(() => setParty(false), 3200)
    return () => clearTimeout(timer)
  }, [party])
  return party
}

/** Wollknäuel im Gras, reine Dekoration. */
function Yarn() {
  return (
    <svg viewBox="0 0 62 40" className="absolute right-5 bottom-3 w-14" aria-hidden="true" fill="none" stroke="#43283f" strokeWidth="2.6" strokeLinecap="round">
      <path d="M2 34c8 5 14-5 22 0" stroke="var(--accent)" strokeWidth="3" />
      <circle cx="42" cy="21" r="16" fill="#f29aa9" />
      <path d="M30 14c9-4 18 0 23 9M28 22c9-4 17 0 21 9M38 6c8 1 15 6 18 12" />
    </svg>
  )
}

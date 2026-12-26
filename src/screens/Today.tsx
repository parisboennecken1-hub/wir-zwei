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
import { CheckIcon, SlidersIcon, SlotIcon } from '../ui/icons'
import { Mascot, MascotDot } from '../ui/Mascot'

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

      <section aria-label="Euer Stand" className="relative mt-5 overflow-hidden rounded-[2.25rem] bg-card">
        <svg viewBox="0 0 360 110" className="absolute inset-x-0 bottom-0 w-full" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 58c70-44 150-38 210-10s110 18 150-4v66H0Z" fill="var(--hill-back)" />
          <path d="M0 84c90-34 250-38 360-6v32H0Z" fill="var(--hill)" />
        </svg>
        <div className="relative flex h-48 items-end justify-center pb-5">
          <Mascot kind={me.mascot} mood={mood(mineDone)} className={`w-26 ${party ? 'huepfen' : 'wippen'}`} />
          {partner && (
            <Mascot kind={partner.mascot} mood={mood(partnerDone)}
              className={`w-26 ${party ? '-ml-3 huepfen' : `wippen ${together ? '-ml-2' : 'ml-6'}`}`} />
          )}
        </div>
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
                      <MascotDot kind={me.mascot} done={mine} />
                      {partner && <MascotDot kind={partner.mascot} done={status === 'partner' || status === 'beide'} />}
                      <span className="ml-1 text-sm font-bold">{statusText(status, partner?.name ?? null)}</span>
                    </span>
                  </span>
                </Link>
                <button type="button" aria-pressed={mine}
                  aria-label={`${exercise?.title ?? slotNames[slot]} ${mine ? 'zurücknehmen' : 'abhaken'}`}
                  onClick={() => toggle(slot, status)}
                  className={`grid size-14 shrink-0 place-items-center rounded-full border-3 transition-transform active:scale-90 ${mine ? 'border-accent bg-accent text-on-accent' : 'border-soft/50 text-transparent'}`}>
                  <CheckIcon />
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
          <Mascot kind={me.mascot === 'birne' ? 'pfirsich' : 'birne'} className="w-14 shrink-0" />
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

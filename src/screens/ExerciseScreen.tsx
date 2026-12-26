import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { exercises, gentleFor, slotNames } from '../content/exercises'
import { useCouple, useToday } from '../lib/context'
import { readStarted, writeStarted } from '../lib/started'
import type { Slot } from '../lib/types'
import { exerciseFor, plannedExercise, slotStatus } from '../lib/view'
import { BackIcon } from '../ui/icons'
import { statusText } from './Today'

export function ExerciseScreen() {
  const params = useParams()
  const day = params.day ?? ''
  const slot = Number(params.slot) as Slot
  const { store, state, partner } = useCouple()
  const today = useToday()
  const navigate = useNavigate()
  const [, redraw] = useState(0)
  const planned = plannedExercise(state, day, slot)
  const id = exerciseFor(state, day, slot, state.user_id)
  const exercise = exercises.get(id ?? '')
  if (!planned || !exercise) return <Navigate to="/" replace />

  const status = slotStatus(state, day, slot)
  const mine = status === 'ich' || status === 'beide'
  const swapped = id !== planned
  const started = readStarted(state.user_id, store.now()).find((s) => s.day === day && s.slot === slot)
  const isToday = day === today

  function setStarted(at: string | null) {
    writeStarted(state.user_id, store.now(), day, slot, at)
    redraw((n) => n + 1)
  }
  function finish() {
    store.setCheck(day, slot, true, started?.at)
    setStarted(null)
    void navigate('/')
  }

  return (
    <>
      <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-3 font-extrabold text-soft"><BackIcon />Heute</Link>
      <p className="mt-3 font-bold text-soft">{slotNames[slot]}, etwa {exercise.minutes} Minuten</p>
      <h1 className="text-3xl">{exercise.title}</h1>
      <p className="mt-2 text-lg">{exercise.about}</p>
      <p className="mt-2 text-sm font-bold text-soft">{statusText(status, partner?.name ?? null)}</p>

      <ol className="card mt-5 space-y-4">
        {exercise.steps.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sunk text-sm font-extrabold">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <dl className="mt-5 space-y-4 px-1">
        <div><dt className="font-extrabold">Leichter geht es so</dt><dd className="text-soft">{exercise.easier}</dd></div>
        <div><dt className="font-extrabold">Nicht geeignet bei</dt><dd className="text-soft">{exercise.notFor}</dd></div>
        <div><dt className="font-extrabold">Immer gilt</dt><dd className="text-soft">Bei Schwindel oder Schmerzen hörst du sofort auf.</dd></div>
      </dl>

      <div className="mt-6 space-y-2">
        {mine ? (
          isToday ? (
            <button type="button" className="btn-quiet" onClick={() => store.setCheck(day, slot, false)}>Haken zurücknehmen</button>
          ) : null
        ) : started ? (
          <>
            <Elapsed since={started.at} now={store.now} />
            <button type="button" className="btn-main" onClick={finish}>Geschafft</button>
            <button type="button" className="btn-quiet" onClick={() => setStarted(null)}>Abbrechen</button>
          </>
        ) : isToday ? (
          <>
            <button type="button" className="btn-main" onClick={() => setStarted(new Date(store.now()).toISOString())}>Jetzt starten</button>
            {(swapped || !exercise.gentle) && (
              <button type="button" className="btn-quiet"
                onClick={() => store.setSwap(day, slot, swapped ? null : gentleFor(slot).id)}>
                {swapped ? `Zurück zu „${exercises.get(planned)?.title}“` : `Sanfter: ${gentleFor(slot).title}`}
              </button>
            )}
            <p className="px-2 text-center text-sm text-soft">Ein Tausch gilt nur für dich und zählt genauso.</p>
          </>
        ) : (
          <p className="card text-soft">Dieser Tag ist schon vorbei. Heute warten neue Übungen auf euch.</p>
        )}
      </div>
    </>
  )
}

function Elapsed({ since, now }: { since: string; now: () => number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  // Aus der Uhrzeit berechnet, stimmt deshalb auch nach dem Sperren des Handys.
  const seconds = Math.max(0, Math.floor((now() - Date.parse(since)) / 1000))
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return <p role="timer" className="pb-2 text-center text-3xl font-extrabold tabular-nums">{text}</p>
}

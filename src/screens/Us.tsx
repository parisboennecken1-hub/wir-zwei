import { useState, type FormEvent } from 'react'
import { NavLink } from 'react-router'
import { useCouple, useToday } from '../lib/context'
import { addDays, formatDay, mondayOf } from '../lib/days'
import { streakOn } from '../lib/streak'
import { rpc } from '../lib/supabase'
import { PetCat } from '../ui/Cat'
import { Problem } from './Login'

/** Reiter innerhalb von "Wir", damit unten höchstens fünf Bereiche stehen. */
export function UsTabs() {
  return (
    <nav aria-label="Wir" className="mb-5 flex gap-1 rounded-full bg-sunk p-1">
      {[['/wir', 'Zu zweit'], ['/wir/lieder', 'Lieder'], ['/wir/outfits', 'Outfits']].map(([to, label]) => (
        <NavLink key={to} to={to} end className={({ isActive }) =>
          `flex min-h-11 flex-1 items-center justify-center rounded-full font-extrabold ${isActive ? 'bg-card' : 'text-soft'}`}>
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

export function Us() {
  const { partner, me } = useCouple()
  return (
    <>
      <UsTabs />
      <h1 className="text-3xl">{partner ? `${me.name} und ${partner.name}` : 'Werdet ein Team'}</h1>
      {partner ? <Together /> : <Pairing />}
    </>
  )
}

function Together() {
  const { state, me, partner } = useCouple()
  const today = useToday()
  const streak = streakOn(today, state.joint_days)
  const joint = new Set(state.joint_days)
  const days = Array.from({ length: 14 }, (_, i) => addDays(mondayOf(today), i - 7))
  return (
    <>
      <div className="stage mt-4 flex items-end justify-center pt-4 pb-3">
        <PetCat name={me.name} fur={me.mascot} outfit={me.outfit} mood="froh" className="wippen w-36" />
        <PetCat name={partner!.name} fur={partner!.mascot} outfit={partner!.outfit} mood="froh" className="wippen -ml-3 w-36" />
      </div>
      <section className="card mt-4">
        <h2 className="text-xl">
          {streak.length === 0 ? 'Eure Serie wartet auf euch' : `${streak.length} ${streak.length === 1 ? 'Tag' : 'Tage'} in Folge`}
        </h2>
        <p className="mt-1 text-soft">Ein Tag zählt, sobald ihr eine Übung beide geschafft habt.</p>
        <ol className="mt-4 grid grid-cols-7 gap-1.5">
          {days.map((day) => {
            const done = joint.has(day)
            const rest = streak.restDays.includes(day)
            const label = done ? 'zusammen geschafft' : rest ? 'Schontag' : day === today ? 'noch offen' : day > today ? 'kommt noch' : 'Pause'
            return (
              <li key={day} className="text-center text-xs font-bold text-soft">
                <span className={`mx-auto mb-1 grid aspect-square max-w-10 place-items-center rounded-full ${done ? 'bg-accent text-on-accent' : rest ? 'border-2 border-dashed border-accent' : day > today ? 'opacity-60' : 'bg-sunk'} ${day === today ? 'outline-2 outline-offset-2 outline-soft' : ''}`}>
                  <span aria-hidden="true">{formatDay(day, { day: 'numeric' }).replace('.', '')}</span>
                </span>
                <span aria-hidden="true">{formatDay(day, { weekday: 'short' }).slice(0, 2)}</span>
                <span className="sr-only">{formatDay(day, { day: 'numeric', month: 'long' })}: {label}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-4 text-soft">
          {streak.restAvailable
            ? 'Euer Schontag für diese Woche ist noch frei. Fällt ein Tag aus, läuft die Serie einfach weiter.'
            : 'Euer Schontag hat diese Woche schon einen Tag aufgefangen. Am Montag gibt es einen neuen.'}
        </p>
      </section>
    </>
  )
}

const redeemProblems: Record<string, string> = {
  invalid: 'Diesen Code gibt es nicht. Prüfe ihn bitte noch einmal.',
  expired: 'Dieser Code ist abgelaufen oder wurde ersetzt. Bitte um einen neuen.',
  used: 'Dieser Code wurde schon benutzt. Bitte um einen neuen.',
  own: 'Das ist dein eigener Code. Schick ihn deinem Lieblingsmenschen.',
  already_coupled: 'Du bist schon mit jemandem verbunden.',
  too_many: 'Das waren viele Versuche. Probier es in einer Stunde noch einmal.',
}
const pretty = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

function Pairing() {
  const { store, state } = useCouple()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const invite = state.invite && Date.parse(state.invite.expires_at) > store.now() ? state.invite : null

  async function create() {
    setBusy(true)
    setError('')
    const result = await rpc<{ status: string }>('create_invite')
    if (result.failed) setError('Dafür brauchst du Internet. Versuch es gleich noch einmal.')
    await store.refresh()
    setBusy(false)
  }
  async function share() {
    const text = `Komm in unsere App „Wir Zwei“: ${location.origin}\nDein Code: ${pretty(invite!.code)}`
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setCopied(true)
      }
    } catch {
      // Teilen abgebrochen: Der Code steht ja noch da
    }
  }
  async function redeem(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await rpc<{ status: string }>('redeem_invite', { p_code: code })
    if (result.failed) setError('Dafür brauchst du Internet. Versuch es gleich noch einmal.')
    else if (result.data.status !== 'ok') setError(redeemProblems[result.data.status] ?? 'Das hat nicht geklappt.')
    else await store.refresh()
    setBusy(false)
  }

  return (
    <>
      <p className="mt-2 text-soft">Eine Person erstellt den Code, die andere tippt ihn ein. Danach seht ihr eure Haken gegenseitig.</p>
      <Problem text={error} />
      <section className="card mt-5">
        <h2 className="text-xl">Du lädst ein</h2>
        {invite ? (
          <>
            <p className="my-4 rounded-2xl bg-sunk py-4 text-center text-3xl font-extrabold tracking-wider" data-testid="code">{pretty(invite.code)}</p>
            <p className="mb-4 text-sm text-soft">
              Gilt einmal, bis {new Intl.DateTimeFormat('de-DE', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: state.couple.timezone }).format(new Date(invite.expires_at))} Uhr.
            </p>
            <div className="space-y-2">
              <button type="button" className="btn-main" onClick={() => void share()}>{copied ? 'Kopiert' : 'Code verschicken'}</button>
              <button type="button" className="btn-quiet" disabled={busy} onClick={() => void create()}>Neuen Code erstellen</button>
            </div>
          </>
        ) : (
          <button type="button" className="btn-main mt-4" disabled={busy} onClick={() => void create()}>Code erstellen</button>
        )}
      </section>
      <form onSubmit={redeem} className="card mt-4" noValidate>
        <h2 className="text-xl">Du hast einen Code</h2>
        <input aria-label="Einladungscode" className="field my-4 text-center text-xl font-extrabold tracking-wider uppercase placeholder:font-bold"
          placeholder="ABCD-EFGH" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={12}
          value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn-main" disabled={busy || code.replace(/[^a-z0-9]/gi, '').length < 8}>Verbinden</button>
      </form>
    </>
  )
}

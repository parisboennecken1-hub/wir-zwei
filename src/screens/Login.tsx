import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { PetCat } from '../ui/Cat'

const KEY = 'wir-zwei:anmeldung'
/** Beim Wechsel zur Mail-App beendet das Handy die App oft. Danach geht es beim Code weiter. */
function savedLogin(): { email: string; at: number } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { email: string; at: number } | null
    return saved && Date.now() - saved.at < 3600_000 ? saved : null
  } catch {
    return null
  }
}

function explain(error: { status?: number; code?: string; name?: string }) {
  if (error.name === 'AuthRetryableFetchError' || !error.status)
    return 'Keine Verbindung. Prüfe dein Internet und versuch es noch einmal.'
  switch (error.code) {
    case 'otp_expired': return 'Der Code stimmt nicht oder ist abgelaufen. Prüfe die Ziffern oder fordere einen neuen an.'
    case 'over_email_send_rate_limit': return 'Es wurden gerade zu viele Mails verschickt. Warte etwas und versuch es dann erneut.'
    case 'over_request_rate_limit': return 'Das waren zu viele Versuche. Warte ein paar Minuten.'
    case 'signup_disabled': case 'otp_disabled': return 'Diese App nimmt keine neuen Konten mehr an. Prüfe, ob du die richtige Adresse benutzt.'
    case 'email_address_not_authorized': return 'An diese Adresse darf noch nicht gesendet werden. In Supabase fehlt der eigene Mailversand (siehe README).'
    case 'email_address_invalid': case 'validation_failed': return 'Diese E-Mail-Adresse sieht nicht richtig aus.'
    default: return 'Das hat nicht geklappt. Versuch es bitte gleich noch einmal.'
  }
}

export function Login() {
  const [saved, setSaved] = useState(savedLogin)
  const [email, setEmail] = useState(saved?.email ?? '')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const wait = saved ? Math.max(0, Math.ceil((saved.at + 60_000 - now) / 1000)) : 0

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  async function send(event?: FormEvent) {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const address = email.trim().toLowerCase()
    const { error } = await supabase.auth.signInWithOtp({ email: address })
    setBusy(false)
    if (error) return setError(explain(error))
    const next = { email: address, at: Date.now() }
    localStorage.setItem(KEY, JSON.stringify(next))
    setNow(next.at)
    setSaved(next)
    setCode('')
  }

  async function verify(event: FormEvent) {
    event.preventDefault()
    if (busy || !saved) return
    if (code.length < 6) return setError('Der Code hat mindestens 6 Ziffern.')
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.verifyOtp({ email: saved.email, token: code, type: 'email' })
    setBusy(false)
    if (error) setError(explain(error))
    else localStorage.removeItem(KEY)
  }

  function restart() {
    localStorage.removeItem(KEY)
    setSaved(null)
    setCode('')
    setError('')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-6 flex justify-center">
        <PetCat name="Graue Katze" fur="grau" mood="froh" className="w-32" outfit={{ hals: { teil: 'glocke', farbe: 'himmel' } }} />
        <PetCat name="Rote Katze" fur="rot" mood="froh" className="-ml-3 w-32" outfit={{ kopf: { teil: 'schleife', farbe: 'himbeere' } }} />
      </div>
      <h1 className="text-center text-4xl">Wir Zwei</h1>
      {saved ? (
        <form onSubmit={verify} className="mt-6 space-y-4" noValidate>
          <p className="text-center text-soft">
            Wir haben einen Code an <strong className="text-ink">{saved.email}</strong> geschickt. Schau auch im Spam-Ordner nach.
          </p>
          <label className="block">
            <span className="mb-1.5 block font-extrabold">Code aus der Mail</span>
            <input className="field text-center text-2xl font-extrabold tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))} aria-describedby="fehler" />
          </label>
          <Problem text={error} />
          <button className="btn-main" disabled={busy}>{busy ? 'Wird geprüft …' : 'Anmelden'}</button>
          <button type="button" className="btn-quiet" disabled={busy || wait > 0} onClick={() => void send()}>
            {wait > 0 ? `Neuer Code in ${wait} s` : 'Neuen Code senden'}
          </button>
          <button type="button" className="min-h-11 w-full font-bold text-soft underline" onClick={restart}>Andere Adresse</button>
        </form>
      ) : (
        <form onSubmit={send} className="mt-3 space-y-4" noValidate>
          <p className="mb-6 text-center text-soft">Drei kleine Übungen am Tag. Geschafft ist, was ihr beide geschafft habt.</p>
          <label className="block">
            <span className="mb-1.5 block font-extrabold">Deine E-Mail-Adresse</span>
            <input className="field" type="email" autoComplete="email" autoCapitalize="none" value={email}
              onChange={(e) => setEmail(e.target.value)} aria-describedby="fehler" />
          </label>
          <Problem text={error} />
          <button className="btn-main" disabled={busy || !email.includes('@')}>{busy ? 'Wird gesendet …' : 'Code schicken'}</button>
          <p className="text-center text-sm text-soft">Du brauchst kein Passwort.</p>
        </form>
      )}
    </main>
  )
}

export function Problem({ text }: { text: string }) {
  return <p id="fehler" role="alert" className="font-bold text-warn empty:hidden">{text}</p>
}

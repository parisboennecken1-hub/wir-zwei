import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useCouple } from '../lib/context'
import { rpc, supabase } from '../lib/supabase'
import { ConfirmDialog } from '../ui/Dialog'
import { BackIcon } from '../ui/icons'
import { Problem } from './Login'
import { ProfileForm } from './ProfileForm'

const OFFLINE = 'Dafür brauchst du Internet. Versuch es gleich noch einmal.'

export function Settings() {
  const { store, state, me, partner, pending } = useCouple()
  const [ask, setAsk] = useState<'signout' | 'leave' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const zones = useMemo(
    () => [...new Set([state.couple.timezone, ...Intl.supportedValuesOf('timeZone')])].sort(),
    [state.couple.timezone],
  )

  async function changeZone(p_timezone: string) {
    setError('')
    setInfo('')
    const result = await rpc<{ status: string; timezone?: string }>('set_timezone', {
      p_timezone, p_version: state.couple.version,
    })
    if (result.failed) setError(OFFLINE)
    else if (result.data.status === 'conflict')
      setError(`${partner?.name ?? 'Jemand'} hat die Zeitzone gerade auf ${result.data.timezone} gestellt. Wähle noch einmal, wenn du sie ändern möchtest.`)
    else if (result.data.status !== 'ok') setError('Diese Zeitzone kennt der Server nicht.')
    else setInfo('Zeitzone gespeichert.')
    await store.refresh()
  }

  async function download() {
    setError('')
    const result = await rpc<unknown>('export_data')
    if (result.failed) return setError(OFFLINE)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' }))
    link.download = `wir-zwei-${store.today()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }

  async function signOut() {
    store.forget()
    await supabase.auth.signOut({ scope: 'local' })
  }

  async function run(name: 'leave_couple' | 'delete_account') {
    setBusy(true)
    setError('')
    const result = await rpc(name)
    setBusy(false)
    setAsk(null)
    if (result.failed) return setError(OFFLINE)
    if (name === 'delete_account') return signOut()
    setInfo('Ihr seid jetzt getrennt. Deine eigenen Haken sind noch da.')
    await store.refresh()
  }

  return (
    <>
      <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-3 font-extrabold text-soft"><BackIcon />Heute</Link>
      <h1 className="mt-3 mb-5 text-3xl">Einstellungen</h1>
      <Problem text={error} />
      <p role="status" className="font-bold empty:hidden">{info}</p>

      <section className="mt-3">
        <ProfileForm key={`${me.name}${me.mascot}`} submit="Speichern" initial={me} onSaved={() => setInfo('Gespeichert.')}
          note={partner ? `Nimmst du die andere Figur, tauscht ihr: ${partner.name} bekommt dann deine.` : undefined} />
      </section>

      <section className="card mt-8">
        <h2 className="text-xl">Euer Tag</h2>
        <label className="mt-3 block">
          <span className="mb-1.5 block font-extrabold">Zeitzone für euch beide</span>
          <select className="field" value={state.couple.timezone} onChange={(e) => void changeZone(e.target.value)}>
            {zones.map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <p className="mt-2 text-sm text-soft">Um Mitternacht in dieser Zeitzone beginnt für euch beide der neue Tag, auch auf Reisen.</p>
      </section>

      <section className="card mt-4">
        <h2 className="text-xl">App aufs Handy</h2>
        <p className="mt-2 text-soft"><strong className="text-ink">iPhone:</strong> Öffne diese Seite in Safari, tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“.</p>
        <p className="mt-2 text-soft"><strong className="text-ink">Android:</strong> Öffne diese Seite in Chrome, tippe auf die drei Punkte und dann auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>
      </section>

      <section className="card mt-4 space-y-2">
        <h2 className="mb-3 text-xl">Konto und Daten</h2>
        <button type="button" className="btn-quiet" onClick={() => void download()}>Unsere Daten herunterladen</button>
        <button type="button" className="btn-quiet" onClick={() => (pending ? setAsk('signout') : void signOut())}>Abmelden</button>
        {partner && <button type="button" className="btn-quiet" onClick={() => setAsk('leave')}>Von {partner.name} trennen</button>}
        <button type="button" className="btn text-warn underline" onClick={() => { setTyped(''); setAsk('delete') }}>Konto löschen</button>
        <p className="pt-2 text-sm text-soft">Kein Fremder kommt an eure Daten. Wer das Supabase-Konto der App verwaltet, könnte sie dort aber einsehen.</p>
      </section>

      {ask === 'signout' && (
        <ConfirmDialog title="Trotzdem abmelden?" confirm="Abmelden" onConfirm={() => void signOut()} onClose={() => setAsk(null)}>
          <p>Es wurden noch nicht alle Haken gesendet. Sie gehen beim Abmelden verloren. Warte lieber, bis du wieder Internet hast.</p>
        </ConfirmDialog>
      )}
      {ask === 'leave' && partner && (
        <ConfirmDialog title={`Von ${partner.name} trennen?`} confirm="Ja, trennen" busy={busy} onConfirm={() => void run('leave_couple')} onClose={() => setAsk(null)}>
          <p>Ihr seht eure Haken dann nicht mehr gegenseitig, und eure Serie endet. Eigene Haken behält jeder.</p>
          <p>Mit einem neuen Code könnt ihr euch später wieder verbinden.</p>
        </ConfirmDialog>
      )}
      {ask === 'delete' && (
        <ConfirmDialog title="Konto wirklich löschen?" confirm="Endgültig löschen" busy={busy} disabled={typed.trim().toLowerCase() !== 'löschen'}
          onConfirm={() => void run('delete_account')} onClose={() => setAsk(null)}>
          <p>Dein Profil und alle deine Haken werden gelöscht. Das lässt sich nicht rückgängig machen.</p>
          <label className="block text-ink">
            <span className="mb-1.5 block font-extrabold">Tippe zur Bestätigung „löschen“</span>
            <input className="field" autoCapitalize="none" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
        </ConfirmDialog>
      )}
    </>
  )
}

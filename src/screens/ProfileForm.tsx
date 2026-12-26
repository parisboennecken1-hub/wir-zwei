import { useState, type FormEvent } from 'react'
import { useStore } from '../lib/context'
import { rpc } from '../lib/supabase'
import { furs, type Fur } from '../content/wardrobe'
import { Cat } from '../ui/Cat'
import { Problem } from './Login'

export function ProfileForm({ submit, initial, onSaved }: {
  submit: string
  initial?: { name: string; mascot: Fur }
  onSaved?: () => void
}) {
  const { store, state } = useStore()
  const partner = state?.members.find((m) => m.user_id !== state.user_id)
  const [name, setName] = useState(initial?.name ?? '')
  const [mascot, setMascot] = useState<Fur>(initial?.mascot ?? 'rot')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Trag bitte einen Namen ein.')
    setBusy(true)
    setError('')
    const result = await rpc<{ status: string }>('save_profile', { p_name: name, p_mascot: mascot })
    if (!result.failed && result.data.status === 'ok') {
      await store.refresh()
      onSaved?.()
    } else if (result.data?.status === 'taken') {
      setError('Diese Katze ist schon vergeben. Nimm bitte eine andere.')
      await store.refresh()
    } else setError(result.failed === 'offline' ? 'Keine Verbindung. Versuch es gleich noch einmal.' : 'Das ließ sich nicht speichern.')
    setBusy(false)
  }

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <label className="block">
        <span className="mb-1.5 block font-extrabold">Dein Name</span>
        <input className="field" value={name} maxLength={30} autoComplete="given-name" onChange={(e) => setName(e.target.value)} aria-describedby="fehler" />
      </label>
      <fieldset>
        <legend className="mb-1.5 font-extrabold">Deine Katze</legend>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(furs) as Fur[]).map((kind) => (
            <label key={kind} className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-3 border-line bg-card p-1.5 pb-2 text-center text-xs leading-tight font-bold has-disabled:cursor-default has-disabled:opacity-45 has-checked:border-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent">
              <input type="radio" name="figur" className="sr-only" checked={mascot === kind} disabled={partner?.mascot === kind} onChange={() => setMascot(kind)} />
              <Cat fur={kind} mood={mascot === kind ? 'froh' : 'ruhig'} className="w-full" />
              {partner?.mascot === kind ? partner.name : furs[kind]}
            </label>
          ))}
        </div>
      </fieldset>
      <Problem text={error} />
      <button className="btn-main" disabled={busy}>{busy ? 'Wird gespeichert …' : submit}</button>
    </form>
  )
}

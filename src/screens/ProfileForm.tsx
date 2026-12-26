import { useState, type FormEvent } from 'react'
import { useStore } from '../lib/context'
import { rpc } from '../lib/supabase'
import type { Mascot as Kind } from '../lib/types'
import { Mascot, mascotNames } from '../ui/Mascot'
import { Problem } from './Login'

export function ProfileForm({ submit, initial, note, onSaved }: {
  submit: string
  initial?: { name: string; mascot: Kind }
  note?: string
  onSaved?: () => void
}) {
  const { store } = useStore()
  const [name, setName] = useState(initial?.name ?? '')
  const [mascot, setMascot] = useState<Kind>(initial?.mascot ?? 'birne')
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
        <legend className="mb-1.5 font-extrabold">Deine Figur</legend>
        <div className="grid grid-cols-2 gap-3">
          {(['birne', 'pfirsich'] as const).map((kind) => (
            <label key={kind} className="flex cursor-pointer flex-col items-center gap-1 rounded-[1.75rem] border-3 border-transparent bg-card p-4 font-extrabold has-checked:border-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent">
              <input type="radio" name="figur" className="sr-only" checked={mascot === kind} onChange={() => setMascot(kind)} />
              <Mascot kind={kind} mood={mascot === kind ? 'froh' : 'ruhig'} className="w-20" />
              {mascotNames[kind]}
            </label>
          ))}
        </div>
        {note && <p className="mt-2 text-sm text-soft">{note}</p>}
      </fieldset>
      <Problem text={error} />
      <button className="btn-main" disabled={busy}>{busy ? 'Wird gespeichert …' : submit}</button>
    </form>
  )
}

import { useRef, useState, type FormEvent } from 'react'
import {
  colorNames, colors, fixedColor, presets, sameOutfit, surprise, wardrobe, wearSlots,
  type Color, type Outfit, type WearSlot,
} from '../content/wardrobe'
import { useCouple } from '../lib/context'
import { rpc } from '../lib/supabase'
import { Cat, PetCat } from '../ui/Cat'
import { ConfirmDialog } from '../ui/Dialog'
import { Problem } from './Login'
import { UsTabs } from './Us'

const OFFLINE = 'Dafür brauchst du Internet. Versuch es gleich noch einmal.'

export function Outfits() {
  const { store, state, me, partner } = useCouple()
  const [outfit, setOutfit] = useState<Outfit>(me.outfit)
  const [slot, setSlot] = useState<WearSlot>('kopf')
  const [color, setColor] = useState<string>(me.outfit.kopf?.farbe ?? 'himbeere')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [name, setName] = useState('')
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const next = useRef<Outfit | null>(null)
  const saving = useRef(false)

  /** Zieht sofort um und speichert der Reihe nach, damit am Ende das letzte Outfit gilt. */
  async function wear(change: Outfit) {
    setOutfit(change)
    setInfo('')
    next.current = change
    if (saving.current) return
    saving.current = true
    while (next.current) {
      const current: Outfit = next.current
      next.current = null
      const result = await rpc<{ status: string }>('set_outfit', { p_outfit: current })
      if (result.failed) {
        setError('Das Outfit ist noch nicht gespeichert, weil gerade kein Internet da ist.')
        break
      }
      setError('')
    }
    saving.current = false
    await store.refresh()
  }

  function toggle(teil: string) {
    if (outfit[slot]?.teil === teil) {
      const { [slot]: _off, ...rest } = outfit
      void wear(rest)
    } else void wear({ ...outfit, [slot]: { teil, farbe: color } })
  }
  function paint(farbe: Color) {
    setColor(farbe)
    const piece = outfit[slot]
    if (piece) void wear({ ...outfit, [slot]: { ...piece, farbe } })
  }
  function open(to: WearSlot) {
    setSlot(to)
    if (outfit[to]) setColor(outfit[to].farbe)
  }

  async function change(rpcName: string, args: Record<string, unknown>, done: string) {
    setError('')
    const result = await rpc<{ status: string }>(rpcName, args)
    if (result.failed) return setError(OFFLINE)
    if (result.data.status === 'full') return setError('Du hast schon 24 Styles. Lösch zuerst einen alten.')
    if (result.data.status !== 'ok') return setError('Gib dem Style bitte einen Namen.')
    setInfo(done)
    setName('')
    await store.refresh()
  }
  function saveStyle(event: FormEvent) {
    event.preventDefault()
    void change('save_style', { p_name: name, p_outfit: outfit }, `„${name.trim()}“ hängt jetzt in deinem Schrank.`)
  }

  const dressed = Object.keys(outfit).length > 0
  const paintable = !outfit[slot] || !fixedColor.has(outfit[slot].teil)

  return (
    <>
      <UsTabs />
      <h1 className="text-3xl">Kleiderschrank</h1>
      <div className="stage mt-4 flex h-64 items-end justify-center gap-2 pb-4">
        <PetCat name={me.name} fur={me.mascot} outfit={outfit} mood="froh" className="w-44" />
        {partner && <PetCat name={partner.name} fur={partner.mascot} outfit={partner.outfit} mood="ruhig" className="w-24" bubble="-top-3" />}
      </div>
      <p role="status" className="mt-3 font-bold empty:hidden">{info}</p>
      <Problem text={error} />

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn-main" onClick={() => void wear(surprise())}>Überrasch mich</button>
        {partner && Object.keys(partner.outfit).length > 0 && !sameOutfit(outfit, partner.outfit) ? (
          <button type="button" className="btn-quiet" onClick={() => void wear(partner.outfit)}>Partnerlook</button>
        ) : (
          <button type="button" className="btn-quiet" disabled={!dressed} onClick={() => void wear({})}>Alles ausziehen</button>
        )}
      </div>

      <section className="card mt-4 p-4">
        <div role="group" aria-label="Bereich" className="grid grid-cols-6 gap-1.5">
          {wearSlots.map((s, i) => (
            <button key={s} type="button" aria-pressed={slot === s} onClick={() => open(s)}
              className={`min-h-11 rounded-full px-2 font-extrabold ${i < 3 ? 'col-span-2' : 'col-span-3'} ${slot === s ? 'bg-ink text-page' : 'bg-sunk'}`}>
              {wardrobe[s].label}
            </button>
          ))}
        </div>
        <div role="group" aria-label={wardrobe[slot].label} className="mt-4 grid grid-cols-3 gap-2">
          {Object.entries(wardrobe[slot].pieces).map(([teil, label]) => {
            const on = outfit[slot]?.teil === teil
            return (
              <button key={teil} type="button" aria-pressed={on} onClick={() => toggle(teil)}
                className={`flex flex-col items-center rounded-2xl border-3 p-1.5 pb-2 text-sm leading-tight font-bold transition-transform active:scale-95 ${on ? 'border-accent bg-sunk' : 'border-line'}`}>
                <Cat fur={me.mascot} outfit={{ [slot]: { teil, farbe: color } }} className="w-full max-w-20" />
                {label}
              </button>
            )
          })}
        </div>
        {paintable && (
          <div role="group" aria-label="Farbe" className="mt-4 grid grid-cols-8 gap-1.5">
            {(Object.keys(colors) as Color[]).map((c) => (
              <button key={c} type="button" aria-label={colorNames[c]} aria-pressed={color === c} onClick={() => paint(c)}
                className={`aspect-square min-h-8 rounded-full border-3 ${color === c ? 'scale-110 border-ink' : 'border-card'}`}
                style={{ backgroundColor: colors[c] }} />
            ))}
          </div>
        )}
      </section>

      <section className="card mt-4 p-4">
        <h2 className="text-xl">Styles</h2>
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {state.styles.map((s) => (
            <li key={s.id} className="relative">
              <StyleButton fur={me.mascot} name={s.name} outfit={s.outfit} on={sameOutfit(s.outfit, outfit)} onClick={() => void wear(s.outfit)} />
              <button type="button" aria-label={`${s.name} löschen`} onClick={() => setRemoving(s)}
                className="absolute top-0 right-0 grid size-11 place-items-center text-xl font-bold text-soft">×</button>
            </li>
          ))}
          {presets.map((p) => (
            <li key={p.name}><StyleButton fur={me.mascot} name={p.name} outfit={p.outfit} on={sameOutfit(p.outfit, outfit)} onClick={() => void wear(p.outfit)} /></li>
          ))}
        </ul>
        {dressed && (
          <form onSubmit={saveStyle} className="mt-4" noValidate>
            <label className="block">
              <span className="mb-1.5 block font-extrabold">Diesen Style behalten</span>
              <input className="field" placeholder="z. B. Sonntag" maxLength={24} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="btn-quiet mt-2" disabled={!name.trim()}>Speichern</button>
          </form>
        )}
      </section>

      {removing && (
        <ConfirmDialog title="Style löschen?" confirm="Löschen" onClose={() => setRemoving(null)}
          onConfirm={() => { void change('delete_style', { p_id: removing.id }, 'Gelöscht.'); setRemoving(null) }}>
          <p>„{removing.name}“ verschwindet aus deinem Schrank. Die Kleidungsstücke bleiben.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function StyleButton({ fur, name, outfit, on, onClick }: {
  fur: Parameters<typeof Cat>[0]['fur']; name: string; outfit: Outfit; on: boolean; onClick: () => void
}) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`flex h-full w-full flex-col items-center rounded-2xl border-3 p-1.5 pb-2 text-sm leading-tight font-bold transition-transform active:scale-95 ${on ? 'border-accent bg-sunk' : 'border-line'}`}>
      <Cat fur={fur} outfit={outfit} mood="froh" className="w-full max-w-20" />
      <span className="max-w-full">{name}</span>
    </button>
  )
}

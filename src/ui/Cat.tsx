import { useEffect, useId, useState, type ReactNode } from 'react'
import { colors, type Color, type Fur, type Outfit } from '../content/wardrobe'

/** ruhig = noch nichts gemacht, froh = selbst fertig, jubel = beide fertig */
export type Mood = 'ruhig' | 'froh' | 'jubel'

const INK = '#43283f'
const WHITE = '#fffaf5'
const art = { stroke: INK, strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const thin = { ...art, strokeWidth: 2.2 }

type Coat = { base: string; mark: string; belly: string; paw?: string; eye?: string; face?: string }
const coats: Record<Fur, Coat> = {
  rot: { base: '#f7ac6e', mark: '#dd7d42', belly: '#fde5cc' },
  grau: { base: '#b1b7c8', mark: '#7f879e', belly: '#e9ebf2' },
  schwarz: { base: '#5a5270', mark: '#5a5270', belly: '#6b6383', eye: '#fbe08a', face: '#fbeee9' },
  weiss: { base: '#fffaf5', mark: '#fffaf5', belly: '#ffffff' },
  glueck: { base: '#fffaf5', mark: '#f2a062', belly: '#ffffff' },
  siam: { base: '#f8ead8', mark: '#b98f78', belly: '#fdf6ec', paw: '#b98f78', eye: '#9fd0ee' },
  smoking: { base: '#5a5270', mark: '#5a5270', belly: '#fffaf5', paw: '#fffaf5', eye: '#d8ec9b' },
  creme: { base: '#f9e2b8', mark: '#e2b877', belly: '#fff5e0' },
}

const HEAD = 'M28 14c0-5 4-7 8-4l20 15c9-3 19-3 28 0l20-15c4-3 8-1 8 4l2 34c3 6 4 11 4 17 0 23-21 37-48 37S22 88 22 65c0-6 1-11 4-17Z'
const BODY = 'M50 92c-11 11-16 28-16 42 0 15 8 21 20 21h32c12 0 20-6 20-21 0-14-5-31-16-42Z'
const TOP = 'M50 92c-10 10-15 25-16 41 12 9 60 9 72 0-1-16-6-31-16-41Z'
const HEART = 'c-4-7-13-5-13 2 0 6 8 10 13 14 5-4 13-8 13-14 0-7-9-9-13-2Z'

/** Arm oder Schwanz: dicke Linie mit Umriss. */
function Limb({ d, color, width = 11 }: { d: string; color: string; width?: number }) {
  return (
    <>
      <path d={d} fill="none" {...art} strokeWidth={width + 6.4} />
      <path d={d} fill="none" {...art} stroke={color} strokeWidth={width} data-inner />
    </>
  )
}

const Flower = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <g>
    <circle cx={x} cy={y} r="7" fill={c} {...thin} />
    <circle cx={x} cy={y} r="2.4" fill="#f6c945" />
  </g>
)

type Draw = (c: string, clip: string) => ReactNode
const back: Record<string, Draw> = {
  fluegel: (c) => ['M46 112C26 82 2 86 5 108c2 7 5 9 9 10-3 11 12 20 32 14Z', 'M94 112c20-30 44-26 41-4-2 7-5 9-9 10 3 11-12 20-32 14Z'].map((d) => (
    <path key={d} d={d} fill={c} {...art} />
  )),
  umhang: (c) => <path d="M50 94C32 108 17 138 13 157c34 9 80 9 114 0-4-19-19-49-37-63Z" fill={c} {...art} />,
  rucksack: (c) => <path d="M40 98h60c10 0 14 8 14 18v22c0 8-4 12-12 12H38c-8 0-12-4-12-12v-22c0-10 4-18 14-18Z" fill={c} {...art} />,
}
const tops: Record<string, { sleeves?: boolean; draw: Draw }> = {
  ringelpulli: { sleeves: true, draw: (c, clip) => (
    <>
      <path d={TOP} fill={c} />
      <path d="M30 109h80M30 121h80M30 133h80" fill="none" stroke={WHITE} strokeWidth="5" clipPath={`url(#${clip})`} />
      <path d={TOP} fill="none" {...art} />
    </>
  ) },
  hoodie: { sleeves: true, draw: (c) => (
    <>
      <path d={TOP} fill={c} {...art} />
      <path d="M55 122h30l5 12c-12 3-28 3-40 0Z" fill={WHITE} fillOpacity=".35" {...thin} />
      <path d="M62 106v11m16-11v11" fill="none" {...thin} stroke={WHITE} />
    </>
  ) },
  kleid: { draw: (c) => (
    <>
      <path d="M51 92c-6 14-18 36-25 53 6 6 11 6 15 2 5 5 10 5 14 1 5 5 10 5 15 1 5 4 10 4 15-1 4 4 9 4 14-1 4 4 9 4 15-2-7-17-19-39-25-53Z" fill={c} {...art} />
      <path d="M45 118c16 6 34 6 50 0" fill="none" {...thin} />
      <g fill={WHITE}><circle cx="50" cy="133" r="3" /><circle cx="70" cy="136" r="3" /><circle cx="90" cy="133" r="3" /><circle cx="60" cy="126" r="2.4" /><circle cx="80" cy="126" r="2.4" /></g>
    </>
  ) },
  latzhose: { draw: (c) => (
    <>
      <path d="M53 106l-1 17c-8 0-14 2-18 5v12c1 10 8 15 20 15h9l7-7 7 7h9c12 0 19-5 20-15v-12c-4-3-10-5-18-5l-1-17Z" fill={c} {...art} />
      <path d="M59 124h22v7c0 5-22 5-22 0Z" fill={WHITE} fillOpacity=".35" {...thin} />
      <circle cx="58" cy="111" r="2.6" fill="#f6c945" /><circle cx="82" cy="111" r="2.6" fill="#f6c945" />
    </>
  ) },
  regenjacke: { sleeves: true, draw: (c) => (
    <>
      <path d="M50 92c-11 11-19 32-22 50 14 9 70 9 84 0-3-18-11-39-22-50Z" fill={c} {...art} />
      <path d="M70 104v43M40 131h15m30 0h15" fill="none" {...thin} />
      <g fill={WHITE} {...thin} strokeWidth="1.6"><circle cx="76" cy="115" r="2.6" /><circle cx="76" cy="126" r="2.6" /><circle cx="76" cy="137" r="2.6" /></g>
    </>
  ) },
  trikot: { draw: (c) => (
    <>
      <path d={TOP} fill={c} {...art} />
      <path d="M43 104c-3 9-5 19-5 30m59-30c3 9 5 19 5 30" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" />
      <path d="M64 117c1-6 12-6 12 1 0 5-8 7-12 13h13" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ) },
}
const BAND = 'M43 97c15 11 39 11 54 0l3 8c-17 12-43 12-60 0Z'
const necks: Record<string, Draw> = {
  glocke: (c) => <><path d={BAND} fill={c} {...art} /><circle cx="70" cy="115" r="7" fill="#f6c945" {...thin} /><path d="M64 115h12M70 116v5" fill="none" {...thin} /></>,
  schal: (c) => <><path d="M80 106l5 28c5 2 10 1 14-1l-6-30Z" fill={c} {...art} /><path d="M39 95c17 13 45 13 62 0 5 7 3 13-1 15-17 10-43 10-60 0-4-2-6-8-1-15Z" fill={c} {...art} /><path d="M54 104l-2 9m18-7v10m16-12l2 9" fill="none" {...thin} stroke={WHITE} /></>,
  fliege: (c) => <><path d="M70 108c-7-7-14-9-20-8-2 6-2 12 0 17 7 1 14-2 20-9Zm0 0c7-7 14-9 20-8 2 6 2 12 0 17-7 1-14-2-20-9Z" fill={c} {...art} /><rect x="65" y="103" width="10" height="10" rx="4" fill={c} {...thin} /></>,
  perlen: (c) => [[43, 99], [50, 104], [57, 107.5], [64, 109.5], [72, 110], [80, 108.5], [87, 105.5], [94, 101]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.6" fill={c} {...thin} />),
  halstuch: (c) => <><path d="M43 97c15 11 39 11 54 0l3 7-30 26-30-26Z" fill={c} {...art} /><g fill={WHITE}><circle cx="58" cy="110" r="2.2" /><circle cx="70" cy="113" r="2.2" /><circle cx="82" cy="110" r="2.2" /><circle cx="70" cy="122" r="2.2" /></g></>,
}
const glasses: Record<string, Draw> = {
  rund: (c) => <><circle cx="51" cy="64" r="13" fill={WHITE} fillOpacity=".3" {...art} stroke={c} /><circle cx="89" cy="64" r="13" fill={WHITE} fillOpacity=".3" {...art} stroke={c} /><path d="M64 62c4-3 8-3 12 0" fill="none" {...art} stroke={c} /></>,
  sonnenbrille: (c) => <><path d="M36 56h29c1 13-4 19-14 19S36 69 36 56Zm39 0h29c0 13-5 19-15 19s-15-6-14-19Z" fill={c} {...art} /><path d="M64 58h12" fill="none" {...art} /><path d="M42 61l5 7m34-7l5 7" fill="none" {...thin} stroke={WHITE} /></>,
  herzbrille: (c) => <><path d={`M51 59${HEART}M89 59${HEART}`} fill={c} {...art} /><path d="M64 60h12" fill="none" {...art} /><path d="M43 61l3 4m35-4l3 4" fill="none" {...thin} stroke={WHITE} /></>,
  monokel: (c) => <><circle cx="89" cy="64" r="13" fill={WHITE} fillOpacity=".35" {...art} stroke={c} /><path d="M99 73c6 10 5 20-3 28" fill="none" {...thin} stroke={c} /></>,
}
const hats: Record<string, Draw> = {
  schleife: (c) => <><path d="M98 25c-9-9-17-11-23-9-2 7 0 14 4 19 8 0 14-3 19-10Zm0 0c4-11 10-16 17-17 5 6 6 13 5 20-8 3-15 2-22-3Z" fill={c} {...art} /><circle cx="98" cy="25" r="5.5" fill={c} {...thin} /></>,
  muetze: (c) => <><path d="M41 32c0-31 58-31 58 0Z" fill={c} {...art} /><path d="M39 28c20-7 42-7 62 0 3 4 3 8 1 12-21-8-43-8-64 0-2-4-2-8 1-12Z" fill={WHITE} {...art} /><circle cx="70" cy="4" r="7.5" fill={WHITE} {...art} /></>,
  krone: (c) => <><path d="M49 32L44 7l14 10L70 0l12 17L96 7l-5 25c-13-4-29-4-42 0Z" fill={c} {...art} /><g fill={WHITE} {...thin} strokeWidth="1.6"><circle cx="70" cy="21" r="3.2" /><circle cx="57" cy="24" r="2.4" /><circle cx="83" cy="24" r="2.4" /></g></>,
  blumenkranz: (c) => <><path d="M36 36c20-14 48-14 68 0" fill="none" {...art} stroke="#6f9147" strokeWidth="4.5" /><Flower x={38} y={35} c={WHITE} /><Flower x={54} y={28} c={c} /><Flower x={70} y={25} c={WHITE} /><Flower x={86} y={28} c={c} /><Flower x={102} y={35} c={WHITE} /></>,
  partyhut: (c) => <><path d="M50 31L70-6l20 37c-13-5-27-5-40 0Z" fill={c} {...art} /><path d="M59 16l20 11M65 4l11 7" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" /><circle cx="70" cy="-6" r="5.5" fill="#f6c945" {...art} /></>,
  stirnband: (c) => <><path d="M25 45c22-13 68-13 90 0l1 9c-23-12-69-12-92 0Z" fill={c} {...art} /><path d="M26 49.500c22-12 66-12 88 0" fill="none" stroke={WHITE} strokeWidth="2.5" /></>,
  birnenhut: () => <><path d="M70-3c6 0 8 5 9 10 1 6 11 9 11 17 0 9-9 12-20 12s-20-3-20-12c0-8 10-11 11-17 1-5 3-10 9-10Z" fill="#b7cd76" {...art} /><path d="M70-3v-6" fill="none" {...art} /><path d="M71-5c3-6 9-7 14-4-3 6-9 8-14 4Z" fill="#7f9f4d" {...thin} /></>,
  pfirsichhut: () => <><path d="M70 5c11-7 24 2 23 15-1 11-11 17-23 17s-22-6-23-17C46 7 59-2 70 5Z" fill="#f7a981" {...art} /><path d="M70 5c-4 4-5 9-4 14" fill="none" {...thin} stroke="#e07f59" /><path d="M71 3c2-8 9-11 16-9-1 8-8 12-16 9Z" fill="#7f9f4d" {...thin} /></>,
}

const colorOf = (farbe: string) => colors[farbe as Color] ?? colors.himbeere

function Drawing({ fur, outfit, mood, id, faceOnly }: { fur: Fur; outfit: Outfit; mood: Mood; id: string; faceOnly?: boolean }) {
  const coat = coats[fur] ?? coats.rot
  const { base, mark, belly } = coat
  const paw = coat.paw ?? base
  // Unbekannte Teile, etwa aus einer neueren Version, werden einfach nicht gezeichnet.
  const wear = (list: Record<string, Draw>, piece?: { teil: string; farbe: string }) =>
    piece && Object.hasOwn(list, piece.teil) ? list[piece.teil](colorOf(piece.farbe), `${id}-top`) : null
  const top = outfit.oberteil && Object.hasOwn(tops, outfit.oberteil.teil) ? tops[outfit.oberteil.teil] : null
  const topColor = outfit.oberteil ? colorOf(outfit.oberteil.farbe) : base
  const striped = fur === 'rot' || fur === 'grau' || fur === 'creme'
  const eyeInk = coat.eye && fur !== 'siam' ? '#fbeee9' : INK
  const up = mood === 'jubel'
  const arms = up
    ? [['M45 111C32 113 21 107 15 97', 15, 96], ['M95 111c13 2 24-4 30-14', 125, 96]] as const
    : [['M45 107c-8 5-12 13-12 22', 33, 130], ['M95 107c8 5 12 13 12 22', 107, 130]] as const
  return (
    <>
      <defs>
        <clipPath id={`${id}-head`}><path d={HEAD} /></clipPath>
        <clipPath id={`${id}-top`}><path d={TOP} /></clipPath>
      </defs>
      {!faceOnly && <>
      {wear(back, outfit.ruecken)}
      <g className="cat-tail"><Limb d="M96 147c21 5 30-7 26-21-2-8 2-13 8-12" color={fur === 'siam' ? mark : fur === 'glueck' ? mark : base} width={10} /></g>
      <path d={BODY} fill={base} {...art} />
      <path d="M54 118c4-9 28-9 32 0 6 14 4 34-16 34s-22-20-16-34Z" fill={belly} />
      {top?.draw(topColor, `${id}-top`)}
      <ellipse cx="55" cy="155" rx="12" ry="7.5" fill={paw} {...art} />
      <ellipse cx="85" cy="155" rx="12" ry="7.5" fill={paw} {...art} />
      {outfit.ruecken?.teil === 'rucksack' && <path d="M50 97c-3 12-3 22-1 32m41-32c3 12 3 22 1 32" fill="none" {...art} stroke={colorOf(outfit.ruecken.farbe)} strokeWidth="6" />}
      {outfit.oberteil?.teil === 'latzhose' && <path d="M56 110l-5-15m33 15l5-15" fill="none" {...art} stroke={topColor} strokeWidth="6" />}
      {arms.map(([d, x, y]) => (
        <g key={d}>
          <Limb d={d} color={top?.sleeves ? topColor : base} />
          <circle cx={x} cy={y} r="7" fill={paw} {...art} />
        </g>
      ))}
      </>}
      <path d={HEAD} fill={base} />
      <g clipPath={`url(#${id}-head)`}>
        {striped && <path d="M70 22v15M58 23l2 11m22-11l-2 11M20 58l10 2M20 70h9m91-12l-10 2m10 10h-9" fill="none" stroke={mark} strokeWidth="5" strokeLinecap="round" />}
        {fur === 'glueck' && <><path d="M76 0h50v58c-14 14-40 6-40-12 0-8-10-10-10-20Z" fill={mark} /><path d="M10 0h42c4 14 2 30-10 34-12 5-24 2-32-4Z" fill="#6b6070" /></>}
        {fur === 'siam' && <><path d="M10 0h42L28 38 10 40ZM130 0H88l24 38 18 2Z" fill={mark} /><ellipse cx="70" cy="78" rx="23" ry="19" fill={mark} opacity=".55" /></>}
        {fur === 'smoking' && <path d="M70 48c6 12 30 20 30 36 0 14-60 14-60 0 0-16 24-24 30-36Z" fill={belly} />}
      </g>
      <path d="M35 19l2 16 13-7Zm70 0l-2 16-13-7Z" fill="#f29aa9" stroke="#f29aa9" strokeWidth="3" strokeLinejoin="round" />
      <path d={HEAD} fill="none" {...art} />
      <path d="M27 72l-14-3m14 10l-13 3m99-10l14-3m-14 10l13 3" fill="none" {...thin} />
      <ellipse cx="40" cy="78" rx="7" ry="4.5" fill="#ee6f8d" opacity=".5" />
      <ellipse cx="100" cy="78" rx="7" ry="4.5" fill="#ee6f8d" opacity=".5" />
      {mood === 'ruhig' ? (
        <g className="cat-eyes">
          {[51, 89].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="64" rx="7" ry="8.5" fill={coat.eye ?? INK} {...(coat.eye ? thin : {})} />
              {coat.eye && <ellipse cx={x} cy="64" rx="3.6" ry="6" fill={INK} />}
              <circle cx={x + 2.4} cy="60.5" r="2.4" fill="#fff" />
            </g>
          ))}
        </g>
      ) : (
        <path d="M43 66c3-8 13-8 16 0m22 0c3-8 13-8 16 0" fill="none" {...art} stroke={eyeInk} strokeWidth="3.8" />
      )}
      {up && <path d="M62 80h16c0 14-16 14-16 0Z" fill="#c23f62" {...thin} stroke={coat.face ?? INK} />}
      <path d="M61 78c2 5 8 4 9-1 1 5 7 6 9 1" fill="none" {...thin} stroke={coat.face ?? INK} strokeWidth="2.6" />
      <path d="M66.5 72h7L70 76Z" fill="#ee6f8d" stroke="#ee6f8d" strokeWidth="2.5" strokeLinejoin="round" />
      {wear(glasses, outfit.gesicht)}
      {wear(necks, outfit.hals)}
      {wear(hats, outfit.kopf)}
    </>
  )
}

export function Cat({ fur, outfit = {}, mood = 'ruhig', className, sticker = true, faceOnly }: {
  fur: Fur
  outfit?: Outfit
  mood?: Mood
  className?: string
  /** Heller Rand rundherum, wie bei einem Aufkleber. */
  sticker?: boolean
  faceOnly?: boolean
}) {
  const id = useId()
  return (
    <svg viewBox={faceOnly ? '8 -2 124 110' : '-4 -20 148 190'} className={className} aria-hidden="true">
      {sticker && <g className="cat-rim"><Drawing fur={fur} outfit={outfit} mood={mood} id={`${id}r`} faceOnly={faceOnly} /></g>}
      <Drawing fur={fur} outfit={outfit} mood={mood} id={id} faceOnly={faceOnly} />
    </svg>
  )
}

/** Kleines Gesicht als Zeichen für "fertig" oder "noch offen". */
export function CatDot({ fur, done }: { fur: Fur; done: boolean }) {
  return (
    <span className={`grid size-9 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-transparent bg-sunk' : 'border-dashed border-soft/60'}`}>
      <Cat fur={fur} faceOnly sticker={false} mood={done ? 'froh' : 'ruhig'} className={`size-7 ${done ? '' : 'opacity-35 grayscale'}`} />
    </span>
  )
}

const sounds = ['Miau!', 'Prrrr', 'Mrrp?', 'Miiau', 'Schnurr']

/** Katze zum Antippen. Sie hüpft und sagt etwas. */
export function PetCat({ name, className = '', bubble = 'top-0', ...cat }: Parameters<typeof Cat>[0] & { name: string; bubble?: string }) {
  const [pets, setPets] = useState(0)
  const [awake, setAwake] = useState(false)
  useEffect(() => {
    if (!pets) return
    const timer = setTimeout(() => setAwake(false), 1300)
    return () => clearTimeout(timer)
  }, [pets])
  return (
    <button type="button" aria-label={`${name} streicheln`} className={`relative rounded-3xl ${className}`}
      onClick={() => { setPets((n) => n + 1); setAwake(true) }}>
      <span key={pets} className={`block ${awake ? 'huepfer' : ''}`}>
        <Cat {...cat} mood={awake && cat.mood !== 'jubel' ? 'froh' : cat.mood} className="w-full" />
      </span>
      <span role="status" className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-full border-2 border-ink bg-card px-3 py-0.5 text-sm font-extrabold whitespace-nowrap empty:hidden ${bubble}`}>
        {awake ? sounds[pets % sounds.length] : ''}
      </span>
    </button>
  )
}

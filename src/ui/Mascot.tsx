import type { Mascot as Kind } from '../lib/types'

export const mascotNames: Record<Kind, string> = { pfirsich: 'Pfirsich', birne: 'Birne' }

/** ruhig = noch nichts gemacht, froh = selbst fertig, jubel = beide fertig */
export type Mood = 'ruhig' | 'froh' | 'jubel'

const bodies = {
  pfirsich: {
    body: 'M60 34C82 22 108 40 107 72c-1 28-22 46-47 46S14 100 13 72C12 40 38 22 60 34Z',
    fold: 'M60 34c-9 9-12 20-9 32',
    leaf: 'M60 32c2-15 15-22 30-19-2 14-14 22-30 19Z',
    eyes: 76,
  },
  birne: {
    body: 'M60 20c14 0 20 11 22 25 2 13 24 20 24 44 0 21-21 30-46 30S14 110 14 89c0-24 22-31 24-44 2-14 8-25 22-25Z',
    fold: 'M37 60c-7 6-11 12-12 20',
    leaf: 'M62 18c5-12 18-15 29-9-5 11-17 15-29 9Z',
    eyes: 80,
  },
}

export function Mascot({ kind, mood = 'ruhig', className }: { kind: Kind; mood?: Mood; className?: string }) {
  const { body, fold, leaf, eyes } = bodies[kind]
  const line = { fill: 'none', stroke: '#43283f', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const limb = { ...line, stroke: 'var(--limb)', strokeWidth: 5 }
  return (
    <svg viewBox="0 0 120 134" className={className} aria-hidden="true">
      <path d="M47 116v11m26-11v11" {...limb} />
      {mood === 'jubel' ? (
        <path d="M17 78C7 72 4 62 5 52m98 26c10-6 13-16 12-26" {...limb} />
      ) : (
        <path d="M15 86c-6 4-8 9-7 15m97-15c6 4 8 9 7 15" {...limb} />
      )}
      <path d={body} fill={`var(--${kind})`} />
      <path d={fold} fill="none" stroke={`var(--${kind}-tief)`} strokeWidth="4" strokeLinecap="round" />
      <path d={kind === 'birne' ? 'M60 21c0-6 1-10 4-14' : 'M60 35c0-7 0-11-2-16'} {...line} stroke="#7b5236" strokeWidth="5" />
      <path d={leaf} fill="#7f9f4d" />
      <ellipse cx="36" cy={eyes + 11} rx="7" ry="4.5" fill="#e8587a" opacity=".45" />
      <ellipse cx="84" cy={eyes + 11} rx="7" ry="4.5" fill="#e8587a" opacity=".45" />
      {mood === 'ruhig' ? (
        <g fill="#43283f">
          <circle cx="45" cy={eyes} r="4.6" />
          <circle cx="75" cy={eyes} r="4.6" />
          <circle cx="46.6" cy={eyes - 1.6} r="1.5" fill="#fff" />
          <circle cx="76.6" cy={eyes - 1.6} r="1.5" fill="#fff" />
        </g>
      ) : (
        <path d={`M39 ${eyes + 2}c3-6 9-6 12 0m18 0c3-6 9-6 12 0`} {...line} strokeWidth="4" />
      )}
      {mood === 'jubel' ? (
        <path d={`M51 ${eyes + 9}h18c0 13-18 13-18 0Z`} fill="#43283f" />
      ) : (
        <path d={`M53 ${eyes + 9}c3 ${mood === 'froh' ? 7 : 4} 11 ${mood === 'froh' ? 7 : 4} 14 0`} {...line} strokeWidth="3.5" />
      )}
    </svg>
  )
}

/** Kleines Gesicht als Zeichen für "fertig" oder "noch offen" auf den Übungskarten. */
export function MascotDot({ kind, done }: { kind: Kind; done: boolean }) {
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border-2 ${done ? 'border-transparent bg-sunk' : 'border-dashed border-soft/60'}`}
    >
      <Mascot kind={kind} mood={done ? 'froh' : 'ruhig'} className={`size-6 ${done ? '' : 'opacity-35 grayscale'}`} />
    </span>
  )
}

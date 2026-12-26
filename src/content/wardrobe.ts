export const furs = {
  rot: 'Rot getigert', grau: 'Grau getigert', schwarz: 'Schwarz', weiss: 'Weiß',
  glueck: 'Glückskatze', siam: 'Siam', smoking: 'Smoking', creme: 'Creme',
} as const
export type Fur = keyof typeof furs

export const colors = {
  himbeere: '#d9557d', koralle: '#f28b66', sonne: '#f6c945', wiese: '#8dbb5c',
  minze: '#7cc9b5', himmel: '#7db4e6', flieder: '#b79ae0', nacht: '#5b5480',
} as const
export type Color = keyof typeof colors
export const colorNames: Record<Color, string> = {
  himbeere: 'Himbeere', koralle: 'Koralle', sonne: 'Sonne', wiese: 'Wiese',
  minze: 'Minze', himmel: 'Himmel', flieder: 'Flieder', nacht: 'Nacht',
}

export const wardrobe = {
  kopf: {
    label: 'Kopf',
    pieces: {
      schleife: 'Schleife', muetze: 'Mütze', krone: 'Krone', blumenkranz: 'Blumenkranz',
      partyhut: 'Partyhut', stirnband: 'Stirnband', birnenhut: 'Birnenhut', pfirsichhut: 'Pfirsichhut',
    },
  },
  gesicht: {
    label: 'Brille',
    pieces: { rund: 'Runde Brille', sonnenbrille: 'Sonnenbrille', herzbrille: 'Herzbrille', monokel: 'Monokel' },
  },
  hals: {
    label: 'Hals',
    pieces: { glocke: 'Glöckchen', schal: 'Schal', fliege: 'Fliege', perlen: 'Perlenkette', halstuch: 'Halstuch' },
  },
  oberteil: {
    label: 'Kleidung',
    pieces: {
      ringelpulli: 'Ringelpulli', hoodie: 'Hoodie', kleid: 'Kleid', latzhose: 'Latzhose',
      regenjacke: 'Regenjacke', trikot: 'Trikot',
    },
  },
  ruecken: {
    label: 'Rücken',
    pieces: { fluegel: 'Flügel', umhang: 'Umhang', rucksack: 'Rucksack' },
  },
} as const

export type WearSlot = keyof typeof wardrobe
export const wearSlots = Object.keys(wardrobe) as WearSlot[]
/** Teile, die immer gleich aussehen und deshalb keine Farbauswahl haben. */
export const fixedColor = new Set(['birnenhut', 'pfirsichhut'])

export type Outfit = Partial<Record<WearSlot, { teil: string; farbe: string }>>

export const presets: { name: string; outfit: Outfit }[] = [
  { name: 'Regentag', outfit: { oberteil: { teil: 'regenjacke', farbe: 'sonne' }, kopf: { teil: 'muetze', farbe: 'himmel' } } },
  { name: 'Party', outfit: { kopf: { teil: 'partyhut', farbe: 'himbeere' }, hals: { teil: 'fliege', farbe: 'nacht' }, gesicht: { teil: 'herzbrille', farbe: 'himbeere' } } },
  { name: 'Sportlich', outfit: { kopf: { teil: 'stirnband', farbe: 'koralle' }, oberteil: { teil: 'trikot', farbe: 'minze' } } },
  { name: 'Gemütlich', outfit: { oberteil: { teil: 'hoodie', farbe: 'flieder' }, gesicht: { teil: 'rund', farbe: 'nacht' }, hals: { teil: 'schal', farbe: 'koralle' } } },
  { name: 'Königlich', outfit: { kopf: { teil: 'krone', farbe: 'sonne' }, ruecken: { teil: 'umhang', farbe: 'himbeere' }, hals: { teil: 'perlen', farbe: 'sonne' } } },
  { name: 'Frühling', outfit: { kopf: { teil: 'blumenkranz', farbe: 'koralle' }, oberteil: { teil: 'kleid', farbe: 'minze' }, ruecken: { teil: 'fluegel', farbe: 'himmel' } } },
]

const pick = <T,>(list: readonly T[], random: () => number) => list[Math.floor(random() * list.length)]

/** Würfelt einen Style. Höchstens drei Farben, damit es zusammenpasst. */
export function surprise(random = Math.random): Outfit {
  const palette = [0, 1, 2].map(() => pick(Object.keys(colors), random))
  const outfit: Outfit = {}
  for (const slot of wearSlots) {
    if (random() < (slot === 'ruecken' || slot === 'gesicht' ? 0.45 : 0.8))
      outfit[slot] = { teil: pick(Object.keys(wardrobe[slot].pieces), random), farbe: pick(palette, random) }
  }
  if (!Object.keys(outfit).length) outfit.kopf = { teil: 'schleife', farbe: palette[0] }
  return outfit
}

/** Gleiches Outfit, egal in welcher Reihenfolge es angezogen wurde. */
export const sameOutfit = (a: Outfit, b: Outfit) =>
  wearSlots.every((s) => a[s]?.teil === b[s]?.teil && a[s]?.farbe === b[s]?.farbe)

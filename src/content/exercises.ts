import type { Slot } from '../lib/types'

export type Exercise = {
  id: string
  slot: Slot
  title: string
  minutes: number
  about: string
  steps: string[]
  easier: string
  /** Steht als "Nicht geeignet bei" in der Übung. */
  notFor: string
  gentle?: boolean
}

export const slotNames: Record<Slot, string> = {
  1: 'Atmen',
  2: 'Yoga und Dehnen',
  3: 'Mini-Workout',
}

const breathing =
  'Atemwegs-, Herz- oder Kreislauferkrankungen, Epilepsie, Schwangerschaft: bitte vorher ärztlich abklären.'

// Startauswahl für Etappe 1. Die Kennungen müssen zur Tabelle "exercises" passen (Test vorhanden).
const list: Exercise[] = [
  {
    id: 'box-atmung', slot: 1, title: 'Box-Atmung', minutes: 3,
    about: 'Vier gleich lange Seiten, wie ein Quadrat.',
    steps: [
      'Setz dich bequem hin und lass die Schultern sinken.',
      'Atme 4 Sekunden durch die Nase ein.',
      'Halte den Atem 4 Sekunden, ohne zu pressen.',
      'Atme 4 Sekunden langsam aus.',
      'Warte 4 Sekunden und beginne von vorn. Etwa 3 Minuten lang.',
    ],
    easier: 'Zähle jeweils nur bis 3 oder lass das Halten ganz weg.', notFor: breathing,
  },
  {
    id: 'kohaerentes-atmen', slot: 1, title: 'Gleichmäßig atmen', minutes: 5,
    about: 'Ruhiger Rhythmus mit etwa 5 bis 6 Atemzügen pro Minute.',
    steps: [
      'Setz oder leg dich bequem hin.',
      'Atme etwa 5 Sekunden sanft durch die Nase ein.',
      'Atme etwa 5 Sekunden ebenso sanft wieder aus.',
      'Bleib 5 Minuten bei diesem Rhythmus, ohne Pausen dazwischen.',
    ],
    easier: 'Atme 4 Sekunden ein und 4 Sekunden aus.', notFor: breathing,
  },
  {
    id: 'vier-sieben-acht', slot: 1, title: '4-7-8-Atmung', minutes: 2,
    about: 'Kurz ein, lange aus. Passt gut in den Abend.',
    steps: [
      'Setz dich hin oder leg dich ins Bett.',
      'Atme durch die Nase ein und zähle dabei bis 4.',
      'Halte den Atem und zähle bis 7.',
      'Atme durch den Mund aus und zähle bis 8.',
      'Wiederhole das insgesamt 4 Mal. Mehr Runden braucht es nicht.',
    ],
    easier: 'Zähle schneller. Wichtig ist nur, dass das Ausatmen am längsten dauert.', notFor: breathing,
  },
  {
    id: 'seufzer-atmung', slot: 1, title: 'Doppelter Seufzer', minutes: 3,
    about: 'Zweimal einatmen, einmal lange ausatmen.',
    steps: [
      'Setz dich bequem hin.',
      'Atme tief durch die Nase ein.',
      'Nimm obendrauf noch einen kleinen Schluck Luft durch die Nase.',
      'Atme lange und langsam durch den Mund aus.',
      'Mach in deinem Tempo etwa 3 Minuten weiter.',
    ],
    easier: 'Mach nur 5 Seufzer und atme danach normal weiter.', notFor: breathing,
  },
  {
    id: 'ruhiges-bauchatmen', slot: 1, title: 'Ruhiges Bauchatmen', minutes: 3, gentle: true,
    about: 'Kein Zählen, kein Anhalten.',
    steps: [
      'Leg oder setz dich hin und leg eine Hand auf den Bauch.',
      'Atme ganz normal durch die Nase ein. Der Bauch hebt deine Hand ein wenig.',
      'Atme aus und spüre, wie die Hand wieder sinkt.',
      'Bleib etwa 3 Minuten dabei.',
    ],
    easier: 'Schon eine Minute reicht.', notFor: 'Bei akuter Atemnot: bitte ärztliche Hilfe holen.',
  },
  {
    id: 'katze-kuh', slot: 2, title: 'Katze und Kuh', minutes: 3,
    about: 'Die Wirbelsäule im Atemrhythmus bewegen.',
    steps: [
      'Komm auf Hände und Knie. Hände unter die Schultern, Knie unter die Hüften.',
      'Einatmen: Lass den Bauch sinken und heb die Brust. Das ist die Kuh.',
      'Ausatmen: Mach den Rücken rund und lass den Kopf hängen. Das ist die Katze.',
      'Wechsle etwa 10 Mal langsam hin und her, mach kurz Pause und wiederhole das.',
    ],
    easier: 'Auf einem Stuhl sitzend, die Hände auf den Knien.',
    notFor: 'Frische Verletzungen an Handgelenk, Knie oder Rücken.',
  },
  {
    id: 'sitzende-vorbeuge', slot: 2, title: 'Sitzende Vorbeuge', minutes: 3,
    about: 'Dehnt die Rückseite der Beine.',
    steps: [
      'Setz dich mit ausgestreckten Beinen auf den Boden.',
      'Richte dich beim Einatmen lang auf.',
      'Beug dich beim Ausatmen aus der Hüfte nach vorn, die Knie dürfen weich sein.',
      'Bleib 5 ruhige Atemzüge und komm langsam hoch. 3 Durchgänge.',
    ],
    easier: 'Setz dich auf ein Kissen und beug die Knie deutlich.',
    notFor: 'Bandscheibenprobleme oder frische Verletzungen an der Oberschenkelrückseite.',
  },
  {
    id: 'sphinx', slot: 2, title: 'Sphinx', minutes: 3,
    about: 'Eine sanfte Rückbeuge am Boden.',
    steps: [
      'Leg dich auf den Bauch, die Beine sind lang.',
      'Stell die Ellenbogen unter die Schultern, Unterarme nach vorn.',
      'Heb die Brust und zieh die Schultern weg von den Ohren.',
      'Bleib 5 ruhige Atemzüge und leg dich wieder ab. 3 Durchgänge.',
    ],
    easier: 'Schieb die Ellenbogen weiter nach vorn, dann ist die Beuge flacher.',
    notFor: 'Schwangerschaft, akute Rückenschmerzen oder frische Bauchoperationen.',
  },
  {
    id: 'kindhaltung', slot: 2, title: 'Kindhaltung', minutes: 3,
    about: 'Zusammenrollen und durchatmen.',
    steps: [
      'Knie dich hin, die großen Zehen berühren sich.',
      'Setz dich auf die Fersen und öffne die Knie so weit, wie es angenehm ist.',
      'Beug dich nach vorn und leg die Stirn auf den Boden.',
      'Streck die Arme nach vorn oder leg sie neben dich. Bleib 2 bis 3 Minuten.',
    ],
    easier: 'Leg ein Kissen unter Stirn und Po.',
    notFor: 'Knieverletzungen. In der Schwangerschaft bitte vorher nachfragen.',
  },
  {
    id: 'nacken-schultern', slot: 2, title: 'Nacken und Schultern lösen', minutes: 3, gentle: true,
    about: 'Geht im Sitzen, auch am Schreibtisch.',
    steps: [
      'Setz dich aufrecht hin, beide Füße am Boden.',
      'Zieh die Schultern hoch und lass sie beim Ausatmen fallen. 5 Mal.',
      'Kreise die Schultern langsam nach hinten. 10 Mal.',
      'Neig den Kopf sanft zur Seite, 5 Atemzüge pro Seite. Nicht mit der Hand ziehen.',
    ],
    easier: 'Lass das Neigen des Kopfes weg.', notFor: 'Frische Verletzungen an Hals oder Nacken.',
  },
  {
    id: 'beine-und-po', slot: 3, title: 'Beine und Po', minutes: 6,
    about: 'Drei Übungen, zwei Runden.',
    steps: [
      '40 Sekunden Kniebeugen, die Fersen bleiben am Boden. 20 Sekunden Pause.',
      '40 Sekunden Ausfallschritte nach hinten im Wechsel. 20 Sekunden Pause.',
      '40 Sekunden Brücke: auf dem Rücken liegend die Hüfte heben und senken. 20 Sekunden Pause.',
      'Alles noch einmal.',
    ],
    easier: 'Setz dich bei Kniebeugen auf einen Stuhl und steh wieder auf.',
    notFor: 'Akute Beschwerden an Knie, Hüfte oder Sprunggelenk.',
  },
  {
    id: 'starke-mitte', slot: 3, title: 'Starke Mitte', minutes: 6,
    about: 'Bauch und Rücken, ohne Sit-ups.',
    steps: [
      '30 Sekunden Unterarmstütz, der Körper bildet eine Linie. 30 Sekunden Pause.',
      '40 Sekunden Käfer: auf dem Rücken Arm und Gegenbein im Wechsel strecken. 20 Sekunden Pause.',
      '40 Sekunden Vierfüßler: Arm und Gegenbein im Wechsel heben. 20 Sekunden Pause.',
      'Alles noch einmal. Dabei ruhig weiteratmen.',
    ],
    easier: 'Setz beim Unterarmstütz die Knie ab.',
    notFor: 'Schwangerschaft, akute Rückenschmerzen oder frische Bauchoperationen.',
  },
  {
    id: 'kreislauf-leise', slot: 3, title: 'Leiser Kreislauf', minutes: 5,
    about: 'Bringt in Schwung, ganz ohne Sprünge.',
    steps: [
      '45 Sekunden Marschieren am Platz, die Knie schön hoch. 15 Sekunden Pause.',
      '45 Sekunden Seitschritte mit schwingenden Armen. 15 Sekunden Pause.',
      '45 Sekunden Kniebeugen, beim Hochkommen die Arme strecken. 15 Sekunden Pause.',
      '45 Sekunden Boxen in die Luft. 15 Sekunden Pause.',
      'Eine Minute locker ausgehen.',
    ],
    easier: 'Mach alles kleiner und langsamer.',
    notFor: 'Herz-Kreislauf-Erkrankungen: bitte vorher ärztlich abklären. Nicht mit Fieber.',
  },
  {
    id: 'ganzer-koerper', slot: 3, title: 'Einmal alles', minutes: 8,
    about: 'Vier Übungen, zwei Runden.',
    steps: [
      '40 Sekunden Kniebeugen. 20 Sekunden Pause.',
      '40 Sekunden Liegestütze, an der Wand oder am Boden. 20 Sekunden Pause.',
      '40 Sekunden Brücke auf dem Rücken. 20 Sekunden Pause.',
      '40 Sekunden Marschieren am Platz. 20 Sekunden Pause.',
      'Alles noch einmal.',
    ],
    easier: 'Mach nur eine Runde.',
    notFor: 'Herz-Kreislauf-Erkrankungen: bitte vorher ärztlich abklären. Nicht mit Fieber.',
  },
  {
    id: 'workout-im-sitzen', slot: 3, title: 'Workout im Sitzen', minutes: 5, gentle: true,
    about: 'Bewegung auf einem stabilen Stuhl ohne Rollen.',
    steps: [
      'Eine Minute im Sitzen marschieren.',
      'Eine Minute abwechselnd ein Bein strecken und kurz halten.',
      'Eine Minute die Arme nach vorn, oben und zur Seite führen.',
      'Eine Minute im Wechsel Fersen und Zehenspitzen heben.',
      'Eine Minute locker ausatmen und die Schultern kreisen.',
    ],
    easier: 'Mach zwischen den Teilen so lange Pause, wie du möchtest.',
    notFor: 'Bei Brustschmerzen oder Schwindel nicht üben, sondern ärztliche Hilfe holen.',
  },
]

export const exercises = new Map(list.map((e) => [e.id, e]))
export const gentleFor = (slot: Slot) => list.find((e) => e.slot === slot && e.gentle)!

import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { exercises, gentleFor } from '../src/content/exercises'

it('App und Datenbank kennen dieselben Übungen', () => {
  const sql = readFileSync('supabase/migrations/20261226220000_kern_und_lieder.sql', 'utf8')
  const inDb = [...sql.matchAll(/^ {2}\('([a-z-]+)', (\d), (?:\d|null), (true|false)\)/gm)]
    .map(([, id, slot, gentle]) => `${id} ${slot} ${gentle}`)
  const inApp = [...exercises.values()].map((e) => `${e.id} ${e.slot} ${Boolean(e.gentle)}`)
  expect(inApp.sort()).toEqual(inDb.sort())
  for (const slot of [1, 2, 3] as const) expect(gentleFor(slot).slot).toBe(slot)
})

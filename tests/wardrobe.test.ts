import { expect, it } from 'vitest'
import { colors, presets, sameOutfit, surprise, wardrobe, wearSlots } from '../src/content/wardrobe'

it('Überraschungen und fertige Styles bestehen nur aus vorhandenen Teilen', () => {
  const all = [...Array.from({ length: 300 }, () => surprise()), ...presets.map((p) => p.outfit)]
  for (const outfit of all) {
    expect(Object.keys(outfit).length).toBeGreaterThan(0)
    for (const slot of wearSlots) {
      const piece = outfit[slot]
      if (!piece) continue
      expect(wardrobe[slot].pieces).toHaveProperty(piece.teil)
      expect(colors).toHaveProperty(piece.farbe)
    }
  }
})
it('vergleicht Outfits unabhängig von der Reihenfolge', () => {
  const kopf = { teil: 'krone', farbe: 'sonne' }
  const hals = { teil: 'schal', farbe: 'minze' }
  expect(sameOutfit({ kopf, hals }, { hals, kopf })).toBe(true)
  expect(sameOutfit({ kopf, hals }, { kopf })).toBe(false)
})

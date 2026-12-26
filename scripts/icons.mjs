// Erzeugt die PNG-Symbole aus public/icon.svg: node scripts/icons.mjs
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const svg = readFileSync('public/icon.svg', 'utf8')
const browser = await chromium.launch()
for (const [file, size, scale] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable-512', 512, 0.8], ['apple-touch-icon', 180, 1]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  // Bei "maskable" schneidet Android den Rand ab, deshalb sitzt das Motiv dort kleiner.
  const art = svg.replace('viewBox="0 0 512 512"', `width="${size}" height="${size}" viewBox="${scale === 1 ? '0 0 512 512' : '-64 -64 640 640'}"`)
    .replace('<rect width="512" height="512"', '<rect x="-64" y="-64" width="640" height="640"')
    .replace('M0 372c130-60 380-60 512-6v146H0Z', 'M-64 392C130 312 380 312 576 392V576H-64Z')
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${art}`)
  await page.screenshot({ path: `public/${file}.png` })
}
await browser.close()

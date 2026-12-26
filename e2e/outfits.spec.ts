import { expect, test } from '@playwright/test'
import { newPerson, pair } from './helpers'

test('Outfits kombinieren, live sehen, Partnerlook, Style behalten', async ({ browser }) => {
  const [a, b] = await Promise.all([newPerson(browser, 'Ana'), newPerson(browser, 'Mia')])
  await pair(a.page, b.page)
  for (const { page } of [a, b]) {
    await page.getByRole('link', { name: 'Wir', exact: true }).click()
    await page.getByRole('link', { name: 'Outfits' }).click()
  }
  const button = (name: string) => a.page.getByRole('button', { name, exact: true })
  // Schnell hintereinander: Am Ende muss das letzte Outfit gespeichert sein
  await button('Partyhut').click()
  await button('Krone').click()
  await button('Sonne').click()
  await button('Kleidung').click()
  await button('Hoodie').click()
  await a.page.getByLabel('Diesen Style behalten').fill('Sonntag')
  await button('Speichern').click()
  await expect(button('Sonntag')).toHaveAttribute('aria-pressed', 'true')

  await b.page.getByRole('button', { name: 'Partnerlook' }).click()
  await expect(b.page.getByRole('button', { name: 'Krone', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(b.page.getByRole('button', { name: 'Sonntag' })).toHaveCount(0)

  await a.page.reload()
  await expect(button('Krone')).toHaveAttribute('aria-pressed', 'true')
  await button('Ana streicheln').click()
  await expect(a.page.getByText(/^(Miau!|Prrrr|Mrrp\?|Miiau|Schnurr)$/)).toBeVisible()
  await a.page.getByRole('button', { name: 'Sonntag löschen' }).click()
  await button('Löschen').click()
  await expect(button('Sonntag')).toHaveCount(0)

  // Die Katze der anderen Person ist vergeben
  await a.page.getByRole('link', { name: 'Heute', exact: true }).click()
  await a.page.getByRole('link', { name: 'Einstellungen' }).click()
  await expect(a.page.getByRole('radio', { name: 'Mia' })).toBeDisabled()
  expect([...a.errors, ...b.errors]).toEqual([])
})

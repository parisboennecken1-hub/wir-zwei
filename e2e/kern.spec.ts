import { expect, test } from '@playwright/test'
import { newPerson, pair, signIn } from './helpers'

test('zwei Geräte: koppeln, beide haken ab, beide sehen es live', async ({ browser }) => {
  const [a, b] = await Promise.all([newPerson(browser, 'Ana'), newPerson(browser, 'Đorđe')])
  await expect(a.page.getByText('Zu zweit ist es schöner')).toBeVisible()
  await pair(a.page, b.page)

  const titles = (p: typeof a.page) => p.locator('li .font-extrabold').allInnerTexts()
  expect(await titles(a.page)).toHaveLength(3)
  expect(await titles(a.page)).toEqual(await titles(b.page))

  const card = (p: typeof a.page) => p.getByRole('listitem').first()
  // Schnelles Doppeltippen hakt genau einmal ab
  await card(a.page).getByRole('button', { name: /abhaken/ }).dblclick()
  await expect(card(a.page)).toContainText('Du bist fertig, Đorđe noch nicht')
  await expect(card(b.page)).toContainText('Ana ist fertig, du noch nicht', { timeout: 3000 })
  await card(b.page).getByRole('button', { name: /abhaken/ }).click()
  await expect(a.page.getByText('Zusammen geschafft!')).toBeVisible({ timeout: 3000 })
  for (const { page } of [a, b]) {
    await expect(card(page)).toContainText('Beide geschafft')
    await expect(page.getByText('Euer erster Tag in Folge')).toBeVisible()
  }
  // Zurücknehmen kommt ebenfalls beim anderen an
  await card(a.page).getByRole('button', { name: /zurücknehmen/ }).click()
  await expect(card(b.page)).toContainText('Du bist fertig, Ana noch nicht', { timeout: 3000 })
  expect([...a.errors, ...b.errors]).toEqual([])
})

test('offline abhaken, App schließen, später abgleichen', async ({ browser }) => {
  const a = await newPerson(browser, 'Ana')
  await a.page.evaluate(() => navigator.serviceWorker.ready)
  await a.page.reload()
  await a.context.setOffline(true)
  await a.page.getByRole('button', { name: /abhaken/ }).first().click()
  await expect(a.page.getByText(/Ohne Netz. Deine Haken sind gespeichert/)).toBeVisible()
  // Neu geöffnet, immer noch ohne Netz
  await a.page.reload()
  await expect(a.page.getByRole('button', { name: /zurücknehmen/ })).toHaveCount(1)
  await a.context.setOffline(false)
  await expect(a.page.getByText(/Ohne Netz/)).toBeHidden()
  // Neues Handy: nach der Anmeldung ist alles da
  const phone = await (await browser.newContext()).newPage()
  await new Promise((r) => setTimeout(r, 1100)) // Mails frühestens jede Sekunde
  await signIn(phone, a.email)
  await expect(phone.getByRole('button', { name: /zurücknehmen/ })).toHaveCount(1)
})

test('Mitternacht: gestartete Übung zählt für den Starttag', async ({ browser }) => {
  const a = await newPerson(browser, 'Ana', { serviceWorkers: 'block' })
  // Die Uhr des Geräts läuft weiter, der Server bleibt bei heute. Deshalb nur die Oberfläche prüfen.
  const day = await a.page.evaluate(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date()))
  const before = new Date(Date.parse(`${day}T22:58:00Z`) - (await a.page.evaluate(() => {
    const berlin = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Berlin', timeZoneName: 'longOffset' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName')!.value
    return (Number(berlin.slice(4, 6)) - 1) * 3600_000
  })))
  // Erst den Server sperren: Seine Uhrzeit würde die verstellte Uhr sonst zu Recht korrigieren.
  await a.context.route('**/rest/v1/**', (r) => r.abort())
  await a.page.goto('about:blank')
  await a.page.clock.install({ time: before })
  await a.page.goto('/')
  await a.page.getByRole('listitem').first().getByRole('link').click()
  await a.page.getByRole('button', { name: 'Jetzt starten' }).click()
  await a.page.clock.runFor(5 * 60_000)
  await expect(a.page.getByRole('timer')).toHaveText(/^5:0/)
  await a.page.getByRole('link', { name: 'Heute' }).first().click()
  await expect(a.page.getByText(/Du hast gestern noch/)).toBeVisible()
  await a.page.getByText(/Du hast gestern noch/).click()
  await a.page.getByRole('button', { name: 'Geschafft' }).click()
  const queued = await a.page.evaluate(() =>
    Object.entries(localStorage).filter(([k]) => k.includes('outbox')).flatMap(([, v]) => JSON.parse(v)))
  expect(queued).toHaveLength(1)
  expect(queued[0].day).toBe(day)
  // Der neue Tag ist noch unberührt
  await expect(a.page.getByRole('button', { name: /zurücknehmen/ })).toHaveCount(0)
})

test('sanft tauschen, falsche Codes, trennen und Konto löschen', async ({ browser }) => {
  const [a, b] = await Promise.all([newPerson(browser, 'Ana'), newPerson(browser, 'Mia')])
  await a.page.getByRole('link', { name: 'Wir', exact: true }).click()
  await a.page.getByLabel('Einladungscode').fill('AAAA-AAAA')
  await a.page.getByRole('button', { name: 'Verbinden' }).click()
  await expect(a.page.getByRole('alert')).toContainText('Diesen Code gibt es nicht')
  await pair(a.page, b.page)

  await a.page.getByRole('listitem').first().getByRole('link').click()
  await a.page.getByRole('button', { name: /^Sanfter/ }).click()
  await expect(a.page.getByRole('heading', { name: 'Ruhiges Bauchatmen' })).toBeVisible()
  await a.page.getByRole('link', { name: 'Heute' }).first().click()
  await expect(a.page.getByRole('listitem').first()).toContainText('getauscht')
  await expect(b.page.getByRole('listitem').first()).not.toContainText('Bauchatmen')

  await a.page.getByRole('link', { name: 'Einstellungen' }).click()
  await a.page.getByRole('button', { name: 'Von Mia trennen' }).click()
  await a.page.getByRole('button', { name: 'Ja, trennen' }).click()
  await expect(a.page.getByText('Ihr seid jetzt getrennt')).toBeVisible()
  await expect(b.page.getByText('Zu zweit ist es schöner')).toBeVisible({ timeout: 3000 })

  await a.page.getByRole('button', { name: 'Konto löschen' }).click()
  const confirm = a.page.getByRole('button', { name: 'Endgültig löschen' })
  await expect(confirm).toBeDisabled()
  await a.page.getByLabel(/Tippe zur Bestätigung/).fill('löschen')
  await confirm.click()
  await expect(a.page.getByLabel('Deine E-Mail-Adresse')).toBeVisible()
  expect(await a.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('wir-zwei')))).toEqual([])
})

test('falscher Anmeldecode wird erklärt', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Deine E-Mail-Adresse').fill(`e2e-falsch-${Date.now()}@example.com`)
  await page.getByRole('button', { name: 'Code schicken' }).click()
  await expect(page.getByLabel('Code aus der Mail')).toBeVisible()
  await page.reload() // App wurde beim Blick in die Mails beendet
  await page.getByLabel('Code aus der Mail').fill('000000')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByRole('alert')).toContainText('stimmt nicht oder ist abgelaufen')
})

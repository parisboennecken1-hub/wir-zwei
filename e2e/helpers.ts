import { expect, type Browser, type Page } from '@playwright/test'

const MAIL = 'http://127.0.0.1:54324'

/** Holt den Code aus dem lokalen Test-Postfach, wie ein Mensch aus der Mail-App. */
export async function mailCode(email: string) {
  let code = ''
  await expect.poll(async () => {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()
    if (!list.messages?.[0]) return ''
    const mail = await (await fetch(`${MAIL}/api/v1/message/${list.messages[0].ID}`)).json()
    code = /\b(\d{6})\b/.exec(mail.Text)?.[1] ?? ''
    return code
  }).not.toBe('')
  return code
}

export async function signIn(page: Page, email: string) {
  await page.goto('/')
  await page.getByLabel('Deine E-Mail-Adresse').fill(email)
  await page.getByRole('button', { name: 'Code schicken' }).click()
  await expect(page.getByLabel('Code aus der Mail')).toBeVisible()
  await page.getByLabel('Code aus der Mail').fill(await mailCode(email))
  await page.getByRole('button', { name: 'Anmelden' }).click()
}

/** Eigenes Gerät: getrennte Browser-Sitzung mit eigenem Konto. */
export async function newPerson(browser: Browser, name: string, options = {}) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const email = `e2e-${crypto.randomUUID()}@example.com`
  await signIn(page, email)
  await page.getByLabel('Dein Name').fill(name)
  await page.getByRole('button', { name: 'Los geht’s' }).click()
  await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible()
  return { page, context, email, errors }
}

export async function pair(a: Page, b: Page) {
  await a.getByRole('link', { name: 'Wir', exact: true }).click()
  await a.getByRole('button', { name: 'Code erstellen', exact: true }).click()
  const code = await a.getByTestId('code').innerText()
  await b.getByRole('link', { name: 'Wir', exact: true }).click()
  await b.getByLabel('Einladungscode').fill(code)
  await b.getByRole('button', { name: 'Verbinden' }).click()
  for (const page of [a, b]) {
    await expect(page.getByRole('heading', { name: / und / })).toBeVisible()
    await page.getByRole('link', { name: 'Heute', exact: true }).click()
  }
}

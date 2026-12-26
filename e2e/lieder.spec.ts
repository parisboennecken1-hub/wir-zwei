import { expect, test, type BrowserContext } from '@playwright/test'
import { newPerson, pair } from './helpers'

const id = (n: number) => String(n).padStart(22, '0')
const catalog = [
  { id: id(1), name: 'Đurđevdan', artists: [{ name: 'Bijelo Dugme' }] },
  { id: id(2), name: 'Halo', artists: [{ name: 'Beispielband' }] },
]
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }

/** Nachgebautes Spotify nach der offiziellen Dokumentation. Das echte wird hier nicht berührt. */
async function fakeSpotify(context: BrowserContext) {
  const state = { playlist: [`spotify:track:${id(99)}`], created: [] as unknown[], refreshed: 0, expired: false, challenge: '' }
  await context.route('https://accounts.spotify.com/authorize**', (route) => {
    const q = new URL(route.request().url()).searchParams
    state.challenge = q.get('code_challenge')!
    expect(q.get('scope')).toBe('playlist-modify-private playlist-read-private')
    return route.fulfill({ status: 302, headers: { location: `${q.get('redirect_uri')}?code=c&state=${q.get('state')}` } })
  })
  await context.route('https://accounts.spotify.com/api/token', async (route) => {
    const body = new URLSearchParams(route.request().postData()!)
    if (body.get('grant_type') === 'authorization_code') {
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.get('code_verifier')!))
      expect(Buffer.from(hash).toString('base64url')).toBe(state.challenge)
    } else {
      state.refreshed++
      state.expired = false
    }
    return route.fulfill({ headers: cors, json: { access_token: `t${state.refreshed}`, refresh_token: 'r', expires_in: 3600, token_type: 'Bearer' } })
  })
  await context.route('https://api.spotify.com/v1/**', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    if (state.expired) return route.fulfill({ status: 401, headers: cors, json: {} })
    const url = new URL(request.url())
    const method = request.method()
    if (url.pathname === '/v1/search') {
      expect(Number(url.searchParams.get('limit'))).toBeLessThanOrEqual(10)
      const q = url.searchParams.get('q')!.toLowerCase()
      return route.fulfill({ headers: cors, json: { tracks: { items: catalog.filter((t) => q.includes(t.name.toLowerCase())) } } })
    }
    if (url.pathname === '/v1/me/playlists' && method === 'POST') {
      state.created.push(request.postDataJSON())
      return route.fulfill({ status: 201, headers: cors, json: { id: id(50) } })
    }
    if (url.pathname === `/v1/playlists/${id(50)}/items`) {
      if (method === 'POST') state.playlist.push(...request.postDataJSON().uris)
      if (method === 'DELETE') {
        const gone = request.postDataJSON().items.map((i: { uri: string }) => i.uri)
        state.playlist = state.playlist.filter((u) => !gone.includes(u))
      }
      return route.fulfill({ headers: cors, json: method === 'GET' ? { items: state.playlist.map((uri) => ({ item: { uri } })), next: null } : { snapshot_id: 's' } })
    }
    return route.fulfill({ status: 404, headers: cors, json: {} })
  })
  return state
}

test('Lieder sammeln, Spotify verbinden, Playlist bleibt aktuell', async ({ browser }) => {
  // Der Service Worker würde Anfragen am nachgebauten Spotify vorbeischicken.
  const options = { serviceWorkers: 'block' as const }
  const [a, b] = await Promise.all([newPerson(browser, 'Ana', options), newPerson(browser, 'Mia', options)])
  const spotify = await fakeSpotify(a.context)
  await pair(a.page, b.page)
  for (const { page } of [a, b]) {
    await page.getByRole('link', { name: 'Wir', exact: true }).click()
    await page.getByRole('link', { name: 'Lieder' }).click()
  }
  // Mia hat kein Spotify verbunden und trägt von Hand ein
  await b.page.getByLabel('Titel').fill('Halo')
  await b.page.getByLabel('Von wem?').fill('Beispielband')
  await b.page.getByRole('button', { name: 'Hinzufügen' }).click()
  const list = a.page.getByRole('list', { name: 'Eure Lieder' })
  await expect(list).toContainText('Halo', { timeout: 3000 })

  await a.page.getByRole('button', { name: 'Mit Spotify verbinden' }).click()
  await expect(a.page.getByRole('button', { name: 'Playlist erstellen' })).toBeVisible()
  expect(a.page.url()).toMatch(/\/wir\/lieder$/)
  await a.page.getByRole('button', { name: 'Playlist erstellen' }).click()
  await expect(a.page.getByRole('link', { name: 'Auf Spotify öffnen', exact: true })).toBeVisible()
  expect(spotify.created).toMatchObject([{ name: 'Ana und Mia', public: false }])
  await expect(b.page.getByText('Die Playlist gehört zum Konto von Ana')).toBeVisible({ timeout: 3000 })

  // Suchen und hinzufügen, dabei ist der Zugang gerade abgelaufen
  spotify.expired = true
  await a.page.getByLabel('Lied suchen').fill('Đurđevdan')
  await a.page.getByRole('button', { name: 'Bei Spotify suchen' }).first().click()
  await a.page.getByRole('list', { name: 'Suchergebnisse' }).getByRole('button').click()
  await expect.poll(() => spotify.playlist).toEqual([`spotify:track:${id(99)}`, `spotify:track:${id(1)}`])
  expect(spotify.refreshed).toBe(1)

  // Mias Lied zuordnen
  await list.getByRole('button', { name: 'Bei Spotify suchen' }).click()
  await a.page.getByRole('list', { name: 'Suchergebnisse' }).getByRole('button').click()
  await expect.poll(() => spotify.playlist).toContain(`spotify:track:${id(2)}`)

  // Entfernen wirkt auch bei Spotify, dort selbst Hinzugefügtes bleibt
  await b.page.getByRole('button', { name: 'Đurđevdan entfernen' }).click()
  await b.page.getByRole('button', { name: 'Entfernen', exact: true }).click()
  await expect.poll(() => spotify.playlist).toEqual([`spotify:track:${id(99)}`, `spotify:track:${id(2)}`])
  expect([...a.errors, ...b.errors]).toEqual([])
})

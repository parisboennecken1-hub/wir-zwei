/**
 * Spotify direkt aus dem Browser (PKCE), ohne geheimen Schlüssel.
 * Der Zugang liegt nur auf diesem Gerät, nie in unserer Datenbank.
 */
const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined
const API = 'https://api.spotify.com/v1'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const LOGIN = 'wir-zwei:spotify-anmeldung'

export const spotifyConfigured = Boolean(CLIENT_ID)
export const trackUrl = (id: string) => `https://open.spotify.com/track/${id}`
export const playlistUrl = (id: string) => `https://open.spotify.com/playlist/${id}`

export type Track = { spotify_id: string; title: string; artist: string }
type Tokens = { access: string; refresh: string; until: number }
export type SpotifyProblem = 'offline' | 'login' | 'forbidden' | 'missing' | 'busy' | 'unknown'

export class SpotifyError extends Error {
  problem: SpotifyProblem
  constructor(problem: SpotifyProblem) {
    super(problem)
    this.problem = problem
  }
}

const redirectUri = () => `${location.origin}/spotify`
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

export class Spotify {
  private key: string
  private userId: string
  private refreshing: Promise<string> | null = null

  constructor(userId: string) {
    this.userId = userId
    this.key = `wir-zwei:spotify:${userId}`
  }

  get connected() {
    return Boolean(this.tokens())
  }

  disconnect() {
    localStorage.removeItem(this.key)
  }

  /** Verlässt die App und kommt über /spotify zurück. */
  async connect() {
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)))
    const state = base64url(crypto.getRandomValues(new Uint8Array(16)))
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
    localStorage.setItem(LOGIN, JSON.stringify({ verifier, state, userId: this.userId }))
    location.assign(`https://accounts.spotify.com/authorize?${new URLSearchParams({
      client_id: CLIENT_ID!,
      response_type: 'code',
      redirect_uri: redirectUri(),
      state,
      scope: 'playlist-modify-private playlist-read-private',
      code_challenge_method: 'S256',
      code_challenge: base64url(new Uint8Array(hash)),
    })}`)
  }

  async finishLogin(params: URLSearchParams) {
    const saved = JSON.parse(localStorage.getItem(LOGIN) ?? 'null') as
      { verifier: string; state: string; userId: string } | null
    localStorage.removeItem(LOGIN)
    const code = params.get('code')
    if (!code || !saved || saved.state !== params.get('state') || saved.userId !== this.userId)
      throw new SpotifyError('login')
    await this.requestTokens({
      grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: saved.verifier,
    })
  }

  async search(text: string): Promise<Track[]> {
    const link = /open\.spotify\.com\/(?:intl-\w+\/)?track\/([A-Za-z0-9]{22})/.exec(text)
    if (link) return [toTrack(await this.call(`/tracks/${link[1]}`))]
    const found = await this.call<{ tracks: { items: (RawTrack | null)[] } }>(
      `/search?${new URLSearchParams({ q: text.slice(0, 250), type: 'track', limit: '8' })}`,
    )
    return found.tracks.items.filter((t) => t !== null).map(toTrack)
  }

  async createPlaylist(name: string) {
    const made = await this.call<{ id: string }>('/me/playlists', 'POST', {
      name, public: false, description: 'Unsere Lieblingslieder aus der App Wir Zwei',
    })
    return made.id
  }

  /**
   * Ergänzt fehlende Lieder und nimmt in der App entfernte heraus.
   * Was ihr in Spotify selbst dazugelegt habt, bleibt unangetastet.
   */
  async syncPlaylist(id: string, songs: { spotify_id: string | null; removed: boolean }[]) {
    const present = new Set<string>()
    for (let offset = 0; ; offset += 100) {
      const page = await this.call<{ items: { item?: { uri?: string } | null }[]; next: string | null }>(
        `/playlists/${id}/items?limit=100&offset=${offset}`,
      )
      for (const entry of page.items) if (entry.item?.uri) present.add(entry.item.uri)
      if (!page.next) break
    }
    const uris = (removed: boolean) =>
      songs.flatMap((s) => (s.spotify_id && s.removed === removed ? [`spotify:track:${s.spotify_id}`] : []))
    const missing = uris(false).filter((uri) => !present.has(uri))
    const surplus = uris(true).filter((uri) => present.has(uri))
    for (let i = 0; i < missing.length; i += 100)
      await this.call(`/playlists/${id}/items`, 'POST', { uris: missing.slice(i, i + 100) })
    for (let i = 0; i < surplus.length; i += 100)
      await this.call(`/playlists/${id}/items`, 'DELETE', {
        items: surplus.slice(i, i + 100).map((uri) => ({ uri })),
      })
  }

  private tokens(): Tokens | null {
    try {
      return JSON.parse(localStorage.getItem(this.key) ?? 'null') as Tokens | null
    } catch {
      return null
    }
  }

  private async call<T = unknown>(path: string, method = 'GET', body?: unknown, again = true): Promise<T> {
    const access = await this.accessToken()
    const response = await request(API + path, {
      method,
      headers: { Authorization: `Bearer ${access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (response.ok) return (await response.json()) as T
    if (response.status === 401 && again) {
      const now = this.tokens()
      if (now?.access === access) localStorage.setItem(this.key, JSON.stringify({ ...now, until: 0 }))
      return this.call(path, method, body, false)
    }
    if (response.status === 401) throw new SpotifyError('login')
    if (response.status === 403) throw new SpotifyError('forbidden')
    if (response.status === 404) throw new SpotifyError('missing')
    throw new SpotifyError(response.status === 429 || response.status >= 500 ? 'busy' : 'unknown')
  }

  private async accessToken() {
    const now = this.tokens()
    if (!now) throw new SpotifyError('login')
    if (now.until > Date.now() + 60_000) return now.access
    // Nur einmal gleichzeitig: Beim Erneuern kann der alte Schlüssel ungültig werden.
    this.refreshing ??= this.requestTokens({ grant_type: 'refresh_token', refresh_token: now.refresh })
      .finally(() => { this.refreshing = null })
    return this.refreshing
  }

  private async requestTokens(body: Record<string, string>) {
    const response = await request(TOKEN_URL, {
      method: 'POST', body: new URLSearchParams({ ...body, client_id: CLIENT_ID! }),
    })
    if (!response.ok) {
      if (response.status === 429 || response.status >= 500) throw new SpotifyError('busy')
      this.disconnect() // abgelaufen oder widerrufen
      throw new SpotifyError('login')
    }
    const t = (await response.json()) as { access_token: string; refresh_token?: string; expires_in: number }
    const next: Tokens = {
      access: t.access_token,
      refresh: t.refresh_token ?? body.refresh_token,
      until: Date.now() + t.expires_in * 1000,
    }
    localStorage.setItem(this.key, JSON.stringify(next))
    return next.access
  }
}

type RawTrack = { id: string; name: string; artists: { name: string }[] }
const toTrack = (raw: unknown): Track => {
  const t = raw as RawTrack
  return {
    spotify_id: t.id, title: t.name.slice(0, 200),
    artist: t.artists.map((a) => a.name).join(', ').slice(0, 200),
  }
}

async function request(url: string, init: RequestInit) {
  try {
    return await fetch(url, init)
  } catch {
    throw new SpotifyError('offline')
  }
}

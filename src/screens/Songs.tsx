import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCouple } from '../lib/context'
import { playlistUrl, Spotify, SpotifyError, spotifyConfigured, trackUrl, type SpotifyProblem, type Track } from '../lib/spotify'
import { rpc } from '../lib/supabase'
import type { Song } from '../lib/types'
import { ConfirmDialog } from '../ui/Dialog'
import { MascotDot } from '../ui/Mascot'
import { Problem } from './Login'
import { UsTabs } from './Us'

const problems: Record<SpotifyProblem, string> = {
  offline: 'Spotify ist gerade nicht erreichbar. Prüfe dein Internet.',
  login: 'Die Verbindung zu Spotify hat nicht geklappt oder ist abgelaufen. Verbinde dich bitte neu.',
  forbidden: 'Spotify erlaubt das mit diesem Konto nicht. Das Konto muss im Spotify-Dashboard unter „User Management“ eingetragen sein.',
  missing: 'Die Playlist gibt es bei Spotify nicht mehr.',
  busy: 'Spotify nimmt gerade keine Anfragen an. Versuch es später noch einmal.',
  unknown: 'Spotify hat unerwartet geantwortet. Versuch es später noch einmal.',
}
const OFFLINE = 'Dafür brauchst du Internet. Versuch es gleich noch einmal.'

export function Songs() {
  const { store, state, me, partner } = useCouple()
  const location = useLocation()
  const navigate = useNavigate()
  const spotify = useMemo(() => new Spotify(state.user_id), [state.user_id])
  const [connected, setConnected] = useState(spotify.connected)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [text, setText] = useState('')
  const [artist, setArtist] = useState('')
  const [results, setResults] = useState<Track[] | null>(null)
  const [matching, setMatching] = useState<Song | null>(null)
  const [removing, setRemoving] = useState<Song | null>(null)
  const [playlistGone, setPlaylistGone] = useState(false)

  const songs = state.songs.filter((s) => !s.removed)
  const playlist = state.playlist
  const isMine = playlist?.created_by === state.user_id
  const owner = isMine ? me.name : (partner?.name ?? '')
  const unmatched = songs.filter((s) => !s.spotify_id).length

  const fail = useCallback((problem: unknown) => {
    const kind = problem instanceof SpotifyError ? problem.problem : 'unknown'
    setError(problems[kind])
    setConnected(spotify.connected)
    if (kind === 'missing') setPlaylistGone(true)
  }, [spotify])

  // Rückkehr von Spotify. Der Code in der Adresse gilt nur einmal.
  const handled = useRef(false)
  useEffect(() => {
    if (location.pathname !== '/spotify' || handled.current) return
    handled.current = true
    const params = new URLSearchParams(location.search)
    void navigate('/wir/lieder', { replace: true })
    if (params.get('error') === 'access_denied') setInfo('Alles gut, Spotify bleibt unverbunden.')
    else spotify.finishLogin(params).then(() => setConnected(true), fail)
  }, [location, navigate, spotify, fail])

  // Hält die Playlist aktuell, solange dieser Reiter offen ist. Schreiben darf nur, wem sie gehört.
  const wanted = JSON.stringify([playlist?.spotify_id, state.songs.map((s) => [s.spotify_id, s.removed])])
  const syncing = useRef<Promise<void>>(Promise.resolve())
  const synced = useRef('')
  useEffect(() => {
    if (!connected || !isMine || !playlist || synced.current === wanted) return
    synced.current = wanted
    const list = state.songs
    // Der Reihe nach, damit kein Lied doppelt landet.
    syncing.current = syncing.current.then(() => spotify.syncPlaylist(playlist.spotify_id, list)).catch((e) => {
      synced.current = ''
      fail(e)
    })
  }, [connected, isMine, playlist, wanted, state.songs, spotify, fail])

  async function save(name: string, args: Record<string, unknown>, done: string) {
    setError('')
    const result = await rpc<{ status: string }>(name, args)
    if (result.failed) return setError(OFFLINE)
    if (result.data.status === 'full') return setError('Eure Liste ist mit 500 Liedern voll.')
    if (result.data.status === 'invalid') return setError('Trag bitte einen Titel ein.')
    setInfo(result.data.status === 'exists' ? 'Das Lied ist schon in eurer Liste.' : done)
    setText('')
    setArtist('')
    setResults(null)
    setMatching(null)
    await store.refresh()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setInfo('')
    if (connected) await find(text)
    else await save('add_song', { p_title: text, p_artist: artist, p_spotify_id: null }, `„${text.trim()}“ ist in eurer Liste.`)
    setBusy(false)
  }

  async function find(query: string) {
    setError('')
    try {
      setResults(await spotify.search(query))
    } catch (e) {
      fail(e)
    }
  }

  function pick(track: Track) {
    const args = { p_title: track.title, p_artist: track.artist, p_spotify_id: track.spotify_id }
    void save(matching ? 'match_song' : 'add_song', matching ? { ...args, p_id: matching.id } : args,
      `„${track.title}“ ist in eurer Liste.`)
  }

  async function createPlaylist() {
    setBusy(true)
    setError('')
    try {
      const name = partner ? `${me.name} und ${partner.name}` : `Lieblingslieder von ${me.name}`
      const id = await spotify.createPlaylist(name)
      const result = await rpc<{ status: string }>('save_playlist', {
        p_spotify_id: id, p_replaces: playlistGone ? playlist?.spotify_id : null,
      })
      if (result.failed) setError(OFFLINE)
      else {
        setInfo(result.data.status === 'exists' ? 'Ihr hattet schon eine Playlist, sie bleibt eure gemeinsame.' : 'Eure Playlist ist da.')
        setPlaylistGone(false)
      }
      await store.refresh()
    } catch (e) {
      fail(e)
    }
    setBusy(false)
  }

  return (
    <>
      <UsTabs />
      <h1 className="text-3xl">Unsere Lieder</h1>
      <p role="status" className="mt-2 font-bold empty:hidden">{info}</p>
      <div className="mt-2"><Problem text={error} /></div>

      <form onSubmit={submit} className="card mt-4 space-y-3" noValidate>
        {matching && <p className="font-bold">Welches ist „{matching.title}“?</p>}
        <label className="block">
          <span className="mb-1.5 block font-extrabold">{connected ? 'Lied suchen oder Link einfügen' : 'Titel'}</span>
          <input className="field" value={text} maxLength={200} autoComplete="off" enterKeyHint={connected ? 'search' : 'done'}
            onChange={(e) => setText(e.target.value)} />
        </label>
        {!connected && (
          <label className="block">
            <span className="mb-1.5 block font-extrabold">Von wem?</span>
            <input className="field" value={artist} maxLength={200} autoComplete="off" onChange={(e) => setArtist(e.target.value)} />
          </label>
        )}
        <button className="btn-main" disabled={busy || !text.trim()}>{connected ? 'Bei Spotify suchen' : 'Hinzufügen'}</button>
        {results && (
          <ul aria-label="Suchergebnisse" className="divide-y-2 divide-line">
            {results.length === 0 && <li className="py-3 text-soft">Nichts gefunden. Versuch es mit weniger Wörtern.</li>}
            {results.map((t) => (
              <li key={t.spotify_id}>
                <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => pick(t)}>
                  <span className="min-w-0 flex-1"><SongText title={t.title} artist={t.artist} /></span>
                  <span className="font-extrabold text-accent">{matching ? 'Dieses' : 'Dazu'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {(results || matching) && (
          <button type="button" className="min-h-11 w-full font-bold text-soft underline"
            onClick={() => { setResults(null); setMatching(null); setText('') }}>Suche schließen</button>
        )}
      </form>

      {songs.length === 0 ? (
        <p className="mt-6 text-center text-soft">Welches Lied gehört zu euch? Fang mit dem ersten an.</p>
      ) : (
        <ul aria-label="Eure Lieder" className="card mt-4 divide-y-2 divide-line py-2">
          {songs.map((song) => {
            const by = song.added_by === me.user_id ? me : partner
            return (
              <li key={song.id} className="flex items-center gap-3 py-3">
                {by && <span title={`Von ${by.name}`}><MascotDot kind={by.mascot} done /><span className="sr-only">Von {by.name}: </span></span>}
                <div className="min-w-0 flex-1">
                  {song.spotify_id ? (
                    <a href={trackUrl(song.spotify_id)} target="_blank" rel="noreferrer" aria-label={`${song.title} auf Spotify öffnen`} className="block">
                      <SongText title={song.title} artist={song.artist} />
                    </a>
                  ) : (
                    <>
                      <SongText title={song.title} artist={song.artist} />
                      {connected && (
                        <button type="button" className="min-h-11 font-bold text-accent" onClick={() => {
                          const query = `${song.title} ${song.artist}`.trim()
                          setMatching(song); setText(query); setInfo(''); window.scrollTo({ top: 0 }); void find(query)
                        }}>Bei Spotify suchen</button>
                      )}
                    </>
                  )}
                </div>
                <button type="button" aria-label={`${song.title} entfernen`} className="grid size-11 shrink-0 place-items-center text-2xl font-bold text-soft"
                  onClick={() => setRemoving(song)}>×</button>
              </li>
            )
          })}
        </ul>
      )}

      <section className="card mt-4 space-y-3">
        <h2 className="text-xl">Eure Spotify-Playlist</h2>
        {!spotifyConfigured && <p className="text-soft">Spotify ist für diese App noch nicht eingerichtet. Lieder sammeln könnt ihr trotzdem schon.</p>}
        {playlist && !playlistGone && (
          <>
            <a className="btn-main" href={playlistUrl(playlist.spotify_id)} target="_blank" rel="noreferrer">Auf Spotify öffnen</a>
            <p className="text-soft">
              {isMine
                ? connected
                  ? 'Neue Lieder kommen von selbst dazu, sobald du diesen Reiter öffnest.'
                  : 'Verbinde Spotify auf diesem Gerät, damit neue Lieder dazukommen.'
                : `Die Playlist gehört zum Konto von ${owner}. Neue Lieder kommen dazu, sobald ${owner} diesen Reiter öffnet.`}
            </p>
            {unmatched > 0 && <p className="text-soft">{unmatched === 1 ? 'Ein Lied ist' : `${unmatched} Lieder sind`} noch nicht bei Spotify zugeordnet und {unmatched === 1 ? 'fehlt' : 'fehlen'} deshalb in der Playlist.</p>}
          </>
        )}
        {spotifyConfigured && !connected && (
          <>
            {!playlist && <p className="text-soft">Verbinde Spotify. Dann könnt ihr Lieder suchen und eine private Playlist daraus machen. Es reicht, wenn eine Person verbunden ist.</p>}
            <button type="button" className={playlist ? 'btn-quiet' : 'btn-main'} onClick={() => void spotify.connect()}>Mit Spotify verbinden</button>
          </>
        )}
        {connected && (!playlist || (playlistGone && isMine)) && (
          <button type="button" className="btn-main" disabled={busy} onClick={() => void createPlaylist()}>
            {playlistGone ? 'Playlist neu erstellen' : 'Playlist erstellen'}
          </button>
        )}
        {connected && (
          <button type="button" className="min-h-11 w-full font-bold text-soft underline"
            onClick={() => { spotify.disconnect(); setConnected(false); setResults(null); setMatching(null) }}>Spotify auf diesem Gerät trennen</button>
        )}
      </section>

      {removing && (
        <ConfirmDialog title="Lied entfernen?" confirm="Entfernen" onClose={() => setRemoving(null)}
          onConfirm={() => { void save('remove_song', { p_id: removing.id }, 'Entfernt.'); setRemoving(null) }}>
          <p>„{removing.title}“ verschwindet für euch beide{playlist && removing.spotify_id ? ', auch aus der Playlist' : ''}.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

function SongText({ title, artist }: { title: string; artist: string }) {
  return (
    <>
      <span className="block font-extrabold leading-snug">{title}</span>
      {artist && <span className="block text-sm text-soft">{artist}</span>}
    </>
  )
}

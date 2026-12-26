import { describe, expect, it } from 'vitest'
import { addDays, dayIn } from '../../src/lib/days'
import { anonymous, call, couple, person, sql } from './helpers'

const now = () => new Date().toISOString()
const today = () => dayIn('Europe/Berlin', Date.now())
const tick = (done = true, at = now(), day = today(), started = at) => ({
  p_day: day, p_slot: 1, p_done: done, p_started_at: started, p_acted_at: at,
})
/** Mittag bzw. eine andere Uhrzeit gestern, als UTC-Zeitpunkt in Berliner Zeit. */
const yesterdayAt = (time: string) =>
  sql(`select to_char(('${addDays(today(), -1)} ${time}'::timestamp at time zone 'Europe/Berlin') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`)

describe.concurrent('Koppeln', () => {
  it('verbindet zwei Personen und gibt jeder eine eigene Figur', async () => {
    const { a, b } = await couple()
    const state = await call(a.client, 'get_state')
    expect(state.members.map((m: { name: string }) => m.name)).toEqual(['Ana', 'Đorđe'])
    expect(new Set(state.members.map((m: { mascot: string }) => m.mascot)).size).toBe(2)
    expect((await call(b.client, 'get_state')).couple.id).toBe(state.couple.id)
  })
  it('erklärt eigenen, falschen, benutzten, ersetzten und abgelaufenen Code', async () => {
    const [a, b, c] = await Promise.all([person('A'), person('B'), person('C')])
    const redeem = async (who: typeof a, code: string) =>
      (await call(who.client, 'redeem_invite', { p_code: code })).status
    const first = await call(a.client, 'create_invite')
    expect(await redeem(a, first.code)).toBe('own')
    expect(await redeem(b, 'FALSCH99')).toBe('invalid')
    const second = await call(a.client, 'create_invite')
    expect(await redeem(b, first.code)).toBe('expired')
    sql(`update public.invites set expires_at = now() - interval '1 second' where code = '${second.code}'`)
    expect(await redeem(b, second.code)).toBe('expired')
    const third = await call(a.client, 'create_invite')
    expect(await redeem(b, ` ${third.code.slice(0, 4).toLowerCase()}-${third.code.slice(4)} `)).toBe('ok')
    expect(await redeem(c, third.code)).toBe('used')
    expect((await call(a.client, 'create_invite')).status).toBe('already_coupled')
    const other = await call(c.client, 'create_invite')
    expect(await redeem(b, other.code)).toBe('already_coupled')
  })
  it('lässt bei gleichzeitigem Einlösen nur eine Person hinein', async () => {
    const [a, b, c] = await Promise.all([person('A'), person('B'), person('C')])
    const { code } = await call(a.client, 'create_invite')
    const results = await Promise.all(
      [b, c].map((p) => call(p.client, 'redeem_invite', { p_code: code })),
    )
    expect(results.map((r) => r.status).sort()).toEqual(['ok', 'used'])
    expect((await call(a.client, 'get_state')).members).toHaveLength(2)
  })
  it('verkraftet, wenn beide gleichzeitig den Code des anderen einlösen', async () => {
    const [a, b] = await Promise.all([person('A'), person('B')])
    const [ca, cb] = await Promise.all([a, b].map((p) => call(p.client, 'create_invite')))
    await Promise.all([
      call(a.client, 'redeem_invite', { p_code: cb.code }),
      call(b.client, 'redeem_invite', { p_code: ca.code }),
    ])
    const [sa, sb] = await Promise.all([a, b].map((p) => call(p.client, 'get_state')))
    expect(sa.couple.id).toBe(sb.couple.id)
    expect(sa.members).toHaveLength(2)
  })
  it('bremst das Raten von Codes', async () => {
    const a = await person('A')
    for (let i = 0; i < 10; i++) await call(a.client, 'redeem_invite', { p_code: `XXXXXX${i}` })
    expect((await call(a.client, 'redeem_invite', { p_code: 'XXXXXXXX' })).status).toBe('too_many')
  })
})

describe.concurrent('Haken', () => {
  it('beide sehen dieselben drei Übungen', async () => {
    const { a, b } = await couple()
    const plans = await Promise.all([a, b].map(async (p) => (await call(p.client, 'get_state')).plan))
    expect(plans[0]).toEqual(plans[1])
    expect(plans[0].filter((p: { day: string }) => p.day === today())).toHaveLength(3)
  })
  it('gleichzeitig und doppelt gesendet zählt einmal', async () => {
    const { a, b } = await couple()
    const args = tick()
    await Promise.all([a, a, a, b, b, b].map((p) => call(p.client, 'set_check', args)))
    const state = await call(a.client, 'get_state')
    expect(state.checks).toHaveLength(2)
    expect(state.joint_days).toEqual([today()])
  })
  it('zählt erst, wenn beide dieselbe Übung haben, und lässt sich zurücknehmen', async () => {
    const { a, b } = await couple()
    await call(a.client, 'set_check', tick())
    await call(b.client, 'set_check', { ...tick(), p_slot: 2 })
    expect((await call(a.client, 'get_state')).joint_days).toEqual([])
    await call(b.client, 'set_check', tick())
    expect((await call(a.client, 'get_state')).joint_days).toEqual([today()])
    await call(b.client, 'set_check', tick(false))
    expect((await call(a.client, 'get_state')).joint_days).toEqual([])
  })
  it('eine verspätete alte Aktion überschreibt nichts Neueres', async () => {
    const a = await person('A')
    const early = new Date(Date.now() - 2000).toISOString()
    await call(a.client, 'set_check', tick(true))
    await call(a.client, 'set_check', tick(false, early))
    expect((await call(a.client, 'get_state')).checks[0].done).toBe(true)
  })
  it('ordnet offline Abgehaktes dem richtigen Tag zu', async () => {
    const a = await person('A')
    const yesterday = addDays(today(), -1)
    const noon = yesterdayAt('12:00')
    expect((await call(a.client, 'set_check', tick(true, noon, yesterday))).status).toBe('ok')
    expect((await call(a.client, 'set_check', tick(true, noon, today()))).status).toBe('rejected')
  })
  it('über Mitternacht zählt der Tag des Starts', async () => {
    const a = await person('A')
    const day = addDays(today(), -2)
    const start = sql(`select ('${day} 23:55'::timestamp at time zone 'Europe/Berlin')::text`)
    const plus = (h: number) => new Date(Date.parse(start) + h * 3600_000).toISOString()
    expect((await call(a.client, 'set_check', tick(true, plus(0.25), day, start))).status).toBe('ok')
    expect((await call(a.client, 'set_check', tick(true, plus(0.25), addDays(day, 1), start))).status).toBe('rejected')
    // Nachträglich am nächsten Tag zurücknehmen oder nachholen geht nicht
    expect((await call(a.client, 'set_check', tick(false, plus(1), day))).status).toBe('rejected')
    expect((await call(a.client, 'set_check', tick(true, plus(10), day, start))).status).toBe('rejected')
  })
  it('lehnt Zukunft und Unsinn ab', async () => {
    const a = await person('A')
    const far = addDays(today(), 3)
    expect((await call(a.client, 'set_check', tick(true, `${far}T12:00:00Z`, far))).status).toBe('rejected')
    expect((await call(a.client, 'set_check', { ...tick(), p_slot: 7 })).status).toBe('rejected')
    expect((await call(a.client, 'set_check', { ...tick(), p_acted_at: null })).status).toBe('rejected')
  })
  it('Tausch: nur sanfte Übungen, nur für mich, zählt trotzdem', async () => {
    const { a, b } = await couple()
    const swap = (p_exercise: string) =>
      call(a.client, 'set_swap', { p_day: today(), p_slot: 1, p_exercise, p_acted_at: now() })
    expect((await swap('seufzer-atmung')).status).toBe('rejected')
    expect((await swap('nacken-schultern')).status).toBe('rejected')
    expect((await swap('ruhiges-bauchatmen')).status).toBe('ok')
    await Promise.all([a, b].map((p) => call(p.client, 'set_check', tick())))
    const state = await call(b.client, 'get_state')
    expect(state.joint_days).toEqual([today()])
    expect(state.checks.find((c: { user_id: string }) => c.user_id === b.id).exercise_id).not.toBe('ruhiges-bauchatmen')
  })
})

describe.concurrent('Einstellungen und Löschen', () => {
  it('meldet gleichzeitige Änderungen der Zeitzone', async () => {
    const { a, b } = await couple()
    const { couple: c } = await call(a.client, 'get_state')
    const set = (p: typeof a, p_timezone: string) =>
      call(p.client, 'set_timezone', { p_timezone, p_version: c.version })
    expect((await set(a, 'Mars/Olymp')).status).toBe('invalid')
    expect((await set(a, 'Europe/Belgrade')).status).toBe('ok')
    expect(await set(b, 'Asia/Tokyo')).toEqual({ status: 'conflict', timezone: 'Europe/Belgrade' })
  })
  it('Trennen: jeder behält nur die eigenen Haken und sieht den anderen nicht mehr', async () => {
    const { a, b } = await couple()
    await Promise.all([a, b].map((p) => call(p.client, 'set_check', tick())))
    expect((await call(b.client, 'leave_couple')).status).toBe('ok')
    const [sa, sb] = await Promise.all([a, b].map((p) => call(p.client, 'get_state')))
    expect(sa.couple.id).not.toBe(sb.couple.id)
    for (const [who, s] of [[a, sa], [b, sb]]) {
      expect(s.members).toHaveLength(1)
      expect(s.checks.map((c: { user_id: string }) => c.user_id)).toEqual([who.id])
      expect(s.joint_days).toEqual([])
    }
    const { data } = await a.client.from('profiles').select()
    expect(data).toHaveLength(1)
    // Wieder zusammenfinden geht auch
    const { code } = await call(b.client, 'create_invite')
    expect((await call(a.client, 'redeem_invite', { p_code: code })).status).toBe('ok')
  })
  it('Konto löschen entfernt alles von mir, das andere Konto läuft weiter', async () => {
    const { a, b } = await couple()
    await call(a.client, 'set_check', tick())
    await call(a.client, 'delete_account')
    expect(sql(`select (select count(*) from auth.users where id='${a.id}') + (select count(*) from public.checks where user_id='${a.id}') + (select count(*) from public.profiles where id='${a.id}')`)).toBe('0')
    expect((await call(a.client, 'get_state')).status).toBe('account_gone')
    expect((await call(b.client, 'get_state')).members).toHaveLength(1)
    const { couple: c } = await call(b.client, 'get_state')
    await call(b.client, 'delete_account')
    expect(sql(`select count(*) from public.couples where id='${c.id}'`)).toBe('0')
  })
  it('ein doppelt gesendetes Profil legt nur ein Paar an', async () => {
    const a = await person()
    expect((await call(a.client, 'get_state')).status).toBe('needs_profile')
    await Promise.all([1, 2, 3].map(() => call(a.client, 'save_profile', { p_name: ' Ћирило ', p_mascot: 'grau' })))
    expect((await call(a.client, 'get_state')).members).toEqual([{ user_id: a.id, name: 'Ћирило', mascot: 'grau', outfit: {} }])
    expect((await call(a.client, 'save_profile', { p_name: '  ', p_mascot: 'grau' })).status).toBe('invalid')
  })
})

const track = (n: number) => String(n).padStart(22, '0')
describe.concurrent('Lieder', () => {
  const add = (p: Awaited<ReturnType<typeof person>>, p_title: string, p_spotify_id: string | null = null) =>
    call(p.client, 'add_song', { p_title, p_artist: 'Band', p_spotify_id })
  const titles = async (p: Awaited<ReturnType<typeof person>>) =>
    (await call(p.client, 'get_state')).songs.filter((s: { removed: boolean }) => !s.removed)
      .map((s: { title: string }) => s.title).sort()

  it('jedes Lied nur einmal, auch wenn beide es gleichzeitig hinzufügen', async () => {
    const { a, b } = await couple()
    const results = await Promise.all([add(a, 'Đurđevdan', track(1)), add(b, 'Đurđevdan', track(1))])
    expect(results.map((r) => r.status).sort()).toEqual(['exists', 'ok'])
    expect((await add(a, ' ', null)).status).toBe('invalid')
    expect((await add(a, 'X', 'kaputt')).status).toBe('invalid')
  })
  it('Entfernen merkt sich das Lied, Hinzufügen holt es zurück', async () => {
    const a = await person('A')
    await add(a, 'Eins', track(1))
    const id = (await call(a.client, 'get_state')).songs[0].id
    await call(a.client, 'remove_song', { p_id: id })
    expect((await call(a.client, 'get_state')).songs).toMatchObject([{ spotify_id: track(1), removed: true }])
    expect((await add(a, 'Eins', track(1))).status).toBe('ok')
    expect(await titles(a)).toEqual(['Eins'])
  })
  it('ordnet ein von Hand eingetragenes Lied zu', async () => {
    const a = await person('A')
    await add(a, 'eins')
    const id = (await call(a.client, 'get_state')).songs[0].id
    await call(a.client, 'match_song', { p_id: id, p_title: 'Eins', p_artist: 'Band', p_spotify_id: track(1) })
    expect((await call(a.client, 'get_state')).songs).toMatchObject([{ title: 'Eins', spotify_id: track(1) }])
  })
  it('nur eine Playlist, auch bei gleichzeitigem Erstellen', async () => {
    const { a, b } = await couple()
    const save = (p: typeof a, n: number, p_replaces: string | null = null) =>
      call(p.client, 'save_playlist', { p_spotify_id: track(n), p_replaces })
    const r = await Promise.all([save(a, 1), save(b, 2)])
    expect(r.map((x) => x.status).sort()).toEqual(['exists', 'ok'])
    expect(r[0].spotify_id).toBe(r[1].spotify_id)
    expect((await save(a, 3, r[0].spotify_id)).status).toBe('ok')
  })
  it('Koppeln legt Lieder zusammen, Trennen nimmt nur eigene mit', async () => {
    const [a, b] = await Promise.all([person('A'), person('B')])
    await Promise.all([add(a, 'Beide', track(1)), add(b, 'Beide', track(1)), add(a, 'Von A', track(2)), add(b, 'Von B', track(3))])
    const { code } = await call(a.client, 'create_invite')
    expect((await call(b.client, 'redeem_invite', { p_code: code })).status).toBe('ok')
    expect(await titles(a)).toEqual(['Beide', 'Von A', 'Von B'])
    await call(b.client, 'leave_couple')
    expect(await titles(a)).toEqual(['Beide', 'Von A'])
    expect(await titles(b)).toEqual(['Von B'])
  })
})

describe.concurrent('Outfits', () => {
  const krone = { kopf: { teil: 'krone', farbe: 'sonne' } }
  it('der andere sieht mein Outfit, aber nicht meine gespeicherten Styles', async () => {
    const { a, b } = await couple()
    expect((await call(a.client, 'set_outfit', { p_outfit: krone })).status).toBe('ok')
    expect((await call(a.client, 'save_style', { p_name: 'Fest', p_outfit: krone })).status).toBe('ok')
    const state = await call(b.client, 'get_state')
    expect(state.members.find((m: { user_id: string }) => m.user_id === a.id).outfit).toEqual(krone)
    expect(state.styles).toEqual([])
    expect((await b.client.from('styles').select()).data).toEqual([])
    const [style] = (await call(a.client, 'get_state')).styles
    await call(b.client, 'delete_style', { p_id: style.id })
    expect((await call(a.client, 'get_state')).styles).toHaveLength(1)
    await call(a.client, 'delete_style', { p_id: style.id })
    expect((await call(a.client, 'get_state')).styles).toEqual([])
  })
  it('lehnt kaputte Outfits ab', async () => {
    const a = await person('A')
    for (const p_outfit of [null, [], 'x', { bein: krone.kopf }, { kopf: 'krone' }, { kopf: { teil: 'krone' } }, { kopf: { ...krone.kopf, extra: 1 } }, { kopf: { teil: '<script>', farbe: 'rot' } }])
      expect((await call(a.client, 'set_outfit', { p_outfit })).status, JSON.stringify(p_outfit)).toBe('invalid')
  })
  it('jede Katze gibt es im Paar nur einmal, auch gleichzeitig gewählt', async () => {
    const { a, b } = await couple()
    const r = await Promise.all([a, b].map((p) => call(p.client, 'save_profile', { p_name: 'X', p_mascot: 'siam' })))
    expect(r.map((x) => x.status).sort()).toEqual(['ok', 'taken'])
  })
})

describe('Fremde', () => {
  const tables = ['profiles', 'couples', 'couple_members', 'invites', 'daily_plan', 'checks', 'swaps', 'songs', 'playlists']
  it('jede öffentliche Tabelle hat Row Level Security', () => {
    expect(sql(`select string_agg(relname, ',') from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity`)).toBe('')
    const inDb = sql(`select string_agg(relname, ',' order by relname) from pg_class where relnamespace='public'::regnamespace and relkind='r'`)
    expect(inDb.split(',')).toEqual([...tables, 'exercises', 'styles'].sort())
  })
  it('ein drittes Konto sieht nichts und kann nichts ändern', async () => {
    const { a } = await couple()
    const stranger = await person('Fremd')
    await call(a.client, 'set_check', tick())
    await call(a.client, 'set_swap', { p_day: today(), p_slot: 2, p_exercise: 'nacken-schultern', p_acted_at: now() })
    await call(a.client, 'add_song', { p_title: 'Lied', p_artist: 'Band', p_spotify_id: track(1) })
    await call(a.client, 'save_playlist', { p_spotify_id: track(9), p_replaces: null })
    const { couple: c, songs } = await call(a.client, 'get_state')
    await call(stranger.client, 'remove_song', { p_id: songs[0].id })
    expect((await call(a.client, 'get_state')).songs[0].removed).toBe(false)
    for (const table of tables) {
      const own = await a.client.from(table).select()
      expect(own.data?.length, table).toBeGreaterThan(0)
      const column = table === 'couples' ? 'id' : table === 'profiles' ? 'id' : 'couple_id'
      const seen = await stranger.client.from(table).select().eq(column, table === 'profiles' ? a.id : c.id)
      expect(seen.data, table).toEqual([])
      for (const client of [stranger.client, a.client]) {
        const removed = await client.from(table).delete().eq(column, c.id)
        expect(removed.error?.code, table).toBe('42501')
      }
    }
    const write = await stranger.client.from('couple_members').insert({ couple_id: c.id, seat: 2, user_id: stranger.id })
    expect(write.error?.code).toBe('42501')
  })
  it('ohne Anmeldung geht gar nichts', async () => {
    const nobody = anonymous()
    for (const table of tables) expect((await nobody.from(table).select()).error, table).not.toBeNull()
    for (const fn of ['get_state', 'create_invite', 'leave_couple', 'delete_account', 'export_data'])
      expect((await nobody.rpc(fn)).error?.code, fn).toBe('42501')
  })
  it('Live-Kanal: nur das eigene Paar darf zuhören', async () => {
    const { a, b } = await couple()
    const stranger = await person('Fremd')
    const topic = `couple:${(await call(a.client, 'get_state')).couple.id}`
    let events = 0
    const join = async (client: typeof a.client, onEvent?: () => void) => {
      await client.realtime.setAuth()
      return new Promise<string>((resolve) => {
        client.channel(topic, { config: { private: true } })
          .on('broadcast', { event: 'changed' }, () => onEvent?.())
          .subscribe((s) => (s === 'SUBSCRIBED' || s === 'CHANNEL_ERROR') && resolve(s))
      })
    }
    expect(await join(a.client, () => events++)).toBe('SUBSCRIBED')
    expect(await join(stranger.client)).toBe('CHANNEL_ERROR')
    await call(b.client, 'set_check', tick())
    await expect.poll(() => events, { timeout: 5000 }).toBeGreaterThan(0)
    await Promise.all([a.client.removeAllChannels(), stranger.client.removeAllChannels()])
  })
})

import type { RealtimeChannel } from '@supabase/supabase-js'
import { dayIn, type Day } from './days'
import { Outbox } from './outbox'
import { rpc, supabase } from './supabase'
import type { Action, CoupleState, Slot } from './types'
import { applyActions } from './view'

type Snapshot = {
  phase: 'loading' | 'needs_profile' | 'ready' | 'unreachable'
  state: CoupleState | null
  pending: number
  offline: boolean
  notice: string | null
}
type Listener = () => void
const cacheKey = (userId: string) => `wir-zwei:stand2:${userId}`

/** Hält den Stand eines angemeldeten Kontos: Zwischenspeicher, Warteschlange, Live-Hinweise. */
export class CoupleStore {
  snapshot: Snapshot = { phase: 'loading', state: null, pending: 0, offline: false, notice: null }

  private userId: string
  private server: CoupleState | null = null
  /** Schon gesendet, aber noch nicht im geladenen Stand. Verhindert ein Flackern. */
  private sent: Action[] = []
  private outbox: Outbox
  private listeners = new Set<Listener>()
  private channel: RealtimeChannel | null = null
  private channelFor: string | null = null
  private clockOffset = 0
  private lastActed = 0
  private request = 0
  private debounce: ReturnType<typeof setTimeout> | undefined
  private interval: ReturnType<typeof setInterval> | undefined

  constructor(userId: string) {
    this.userId = userId
    this.outbox = new Outbox(localStorage, userId, async (action) => {
      const base = { p_day: action.day, p_slot: action.slot, p_acted_at: action.acted_at }
      const result =
        action.type === 'check'
          ? await rpc<{ status: string }>('set_check', {
              ...base, p_done: action.done, p_started_at: action.started_at,
            })
          : await rpc<{ status: string }>('set_swap', { ...base, p_exercise: action.exercise_id })
      if (result.failed) return 'retry'
      if (result.data.status !== 'ok') return 'rejected'
      this.sent.push(action)
      return 'ok'
    })
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey(userId)) ?? 'null') as {
        state: CoupleState
        offset: number
      } | null
      if (cached) {
        this.server = cached.state
        this.clockOffset = cached.offset
      }
    } catch {
      // Beschädigter Zwischenspeicher: einfach neu laden
    }
    this.publish(this.server ? { phase: 'ready' } : {})
  }

  start = () => {
    void this.sync()
    this.interval = setInterval(() => {
      if (document.visibilityState === 'visible') void this.sync()
    }, 30_000)
    window.addEventListener('online', this.sync)
    window.addEventListener('offline', this.wentOffline)
    document.addEventListener('visibilitychange', this.onVisible)
    return () => {
      clearInterval(this.interval)
      clearTimeout(this.debounce)
      window.removeEventListener('online', this.sync)
      window.removeEventListener('offline', this.wentOffline)
      document.removeEventListener('visibilitychange', this.onVisible)
      if (this.channel) void supabase.removeChannel(this.channel)
      this.channel = null
      this.channelFor = null
    }
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  get = () => this.snapshot

  /** Serverzeit, damit eine falsch gestellte Handyuhr den Tag nicht verschiebt. */
  now = () => Date.now() + this.clockOffset
  today = (): Day => dayIn(this.server?.couple.timezone ?? 'Europe/Berlin', this.now())

  setCheck(day: Day, slot: Slot, done: boolean, startedAt?: string) {
    const acted_at = this.stamp()
    this.enqueue({
      id: crypto.randomUUID(), type: 'check', day, slot, done, acted_at,
      started_at: startedAt ?? acted_at,
    })
  }

  setSwap(day: Day, slot: Slot, exercise_id: string | null) {
    this.enqueue({
      id: crypto.randomUUID(), type: 'swap', day, slot, exercise_id, acted_at: this.stamp(),
    })
  }

  sync = async () => {
    const rejected = await this.outbox.flush()
    if (rejected.length) {
      this.publish({
        notice: 'Eine ältere Änderung ließ sich nicht mehr übernehmen, weil der Tag schon vorbei ist.',
      })
    }
    await this.refresh()
  }

  refresh = async () => {
    const request = ++this.request
    const settled = new Set(this.sent.map((a) => a.id))
    const result = await rpc<CoupleState | { status: 'needs_profile' | 'account_gone' }>('get_state')
    if (request !== this.request) return
    if (result.failed) {
      this.publish({ offline: true, phase: this.server ? 'ready' : 'unreachable' })
      return
    }
    if (result.data.status === 'account_gone') {
      this.forget()
      await supabase.auth.signOut({ scope: 'local' })
      return
    }
    if (result.data.status === 'needs_profile') {
      this.publish({ phase: 'needs_profile', offline: false })
      return
    }
    this.server = result.data as CoupleState
    this.clockOffset = Date.parse(this.server.server_now) - Date.now()
    this.sent = this.sent.filter((a) => !settled.has(a.id))
    this.save(cacheKey(this.userId), { state: this.server, offset: this.clockOffset })
    this.listen(this.server.couple.id)
    this.publish({ phase: 'ready', offline: false })
  }

  dismissNotice = () => this.publish({ notice: null })

  /** Beim Abmelden: nichts Persönliches auf dem Gerät lassen. */
  forget() {
    localStorage.removeItem(cacheKey(this.userId))
    for (const key of Object.keys(localStorage))
      if (key.startsWith('wir-zwei:') && key.includes(this.userId)) localStorage.removeItem(key)
  }

  private enqueue(action: Action) {
    this.outbox.add(action)
    this.publish()
    void this.sync()
  }

  /** Immer später als die vorige Aktion, sonst könnte ein schnelles Zurücknehmen verloren gehen. */
  private stamp() {
    const known = this.snapshot.state
    const mine = [...(known?.checks ?? []), ...(known?.swaps ?? [])]
      .filter((x) => x.user_id === this.userId)
      .map((x) => Date.parse(x.acted_at))
    this.lastActed = Math.max(this.now(), this.lastActed + 1, ...mine.map((t) => Math.ceil(t) + 1))
    return new Date(this.lastActed).toISOString()
  }

  private listen(coupleId: string) {
    if (this.channelFor === coupleId) return
    if (this.channel) void supabase.removeChannel(this.channel)
    this.channelFor = coupleId
    this.channel = supabase
      .channel(`couple:${coupleId}`, { config: { private: true } })
      .on('broadcast', { event: 'changed' }, () => {
        clearTimeout(this.debounce)
        this.debounce = setTimeout(this.refresh, 120)
      })
      .subscribe((status) => {
        // Zwischen Laden und Zuhören kann etwas passiert sein.
        if (status === 'SUBSCRIBED') void this.refresh()
      })
  }

  private onVisible = () => {
    if (document.visibilityState === 'visible') void this.sync()
  }
  private wentOffline = () => this.publish({ offline: true })

  private save(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Speicher voll: Die App läuft weiter, nur ohne Offline-Stand
    }
  }

  private publish(change: Partial<Snapshot> = {}) {
    const pending = this.outbox.list()
    this.snapshot = {
      ...this.snapshot,
      ...change,
      pending: pending.length,
      state: this.server && applyActions(this.server, [...this.sent, ...pending]),
    }
    for (const listener of this.listeners) listener()
  }
}

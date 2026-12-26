import type { Action } from './types'

/** Was der Server zu einer Aktion sagt. "retry" = kein Netz, später noch einmal. */
export type SendResult = 'ok' | 'rejected' | 'retry'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Warteschlange für Haken und Tausch. Liegt im Gerätespeicher und übersteht so auch
 * das Schließen der App. Der Server prüft Zeitstempel, doppeltes Senden schadet nicht.
 */
export class Outbox {
  private running: Promise<Action[]> | null = null
  private storage: Storage
  private key: string
  private send: (action: Action) => Promise<SendResult>

  constructor(storage: Storage, userId: string, send: (action: Action) => Promise<SendResult>) {
    this.storage = storage
    this.key = `wir-zwei:outbox:${userId}`
    this.send = send
  }

  list(): Action[] {
    try {
      const value: unknown = JSON.parse(this.storage.getItem(this.key) ?? '[]')
      return Array.isArray(value) ? (value as Action[]) : []
    } catch {
      return []
    }
  }

  add(action: Action) {
    this.save([...this.list(), action])
  }

  clear() {
    this.storage.removeItem(this.key)
  }

  /** Sendet der Reihe nach und gibt endgültig abgelehnte Aktionen zurück. */
  flush(): Promise<Action[]> {
    this.running ??= this.run().finally(() => {
      this.running = null
    })
    return this.running
  }

  private async run() {
    const rejected: Action[] = []
    for (let next = this.list()[0]; next; next = this.list()[0]) {
      const result = await this.send(next)
      if (result === 'retry') break
      if (result === 'rejected') rejected.push(next)
      const { id } = next
      this.save(this.list().filter((a) => a.id !== id))
    }
    return rejected
  }

  private save(actions: Action[]) {
    this.storage.setItem(this.key, JSON.stringify(actions))
  }
}

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Outbox, type SendResult } from '../src/lib/outbox'
import type { Action, CoupleState } from '../src/lib/types'
import { applyActions, exerciseFor, slotStatus } from '../src/lib/view'

const day = '2026-12-26'
const check = (id: string, done: boolean, acted_at: string): Action => ({
  id, type: 'check', day, slot: 1, done, started_at: acted_at, acted_at,
})
const state: CoupleState = {
  status: 'ok', server_now: '2026-12-26T12:00:00Z', user_id: 'ich',
  couple: { id: 'p', timezone: 'Europe/Berlin', version: 1 },
  members: [
    { user_id: 'ich', name: 'A', mascot: 'grau', outfit: {} },
    { user_id: 'du', name: 'B', mascot: 'rot', outfit: {} },
  ],
  invite: null,
  plan: [{ day, slot: 1, exercise_id: 'box-atmung' }],
  checks: [{ user_id: 'du', day, slot: 1, exercise_id: 'box-atmung', done: true, acted_at: '2026-12-26T08:00:00Z' }],
  swaps: [], joint_days: [], songs: [], styles: [], playlist: null,
}

describe('Ansicht mit offenen Aktionen', () => {
  it('doppeltes Abhaken zählt einmal und macht den Tag gemeinsam', () => {
    const next = applyActions(state, [
      check('1', true, '2026-12-26T09:00:00Z'),
      check('2', true, '2026-12-26T09:00:00Z'),
    ])
    expect(next.checks).toHaveLength(2)
    expect(slotStatus(next, day, 1)).toBe('beide')
    expect(next.joint_days).toEqual([day])
  })
  it('Zurücknehmen entfernt den gemeinsamen Tag wieder', () => {
    const next = applyActions(state, [
      check('1', true, '2026-12-26T09:00:00Z'),
      check('2', false, '2026-12-26T09:01:00Z'),
    ])
    expect(slotStatus(next, day, 1)).toBe('partner')
    expect(next.joint_days).toEqual([])
  })
  it('eine alte Aktion überschreibt keinen neueren Stand', () => {
    const newer = applyActions(state, [check('1', true, '2026-12-26T09:00:00Z')])
    expect(slotStatus(applyActions(newer, [check('0', false, '2026-12-26T08:30:00Z')]), day, 1)).toBe('beide')
  })
  it('ein Tausch gilt nur für mich', () => {
    const next = applyActions(state, [
      { id: 't', type: 'swap', day, slot: 1, exercise_id: 'ruhiges-bauchatmen', acted_at: '2026-12-26T09:00:00Z' },
    ])
    expect(exerciseFor(next, day, 1, 'ich')).toBe('ruhiges-bauchatmen')
    expect(exerciseFor(next, day, 1, 'du')).toBe('box-atmung')
  })
})

describe('Warteschlange', () => {
  let data: Map<string, string>
  let storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  beforeEach(() => {
    data = new Map()
    storage = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    }
  })
  it('behält alles ohne Netz und sendet später in der richtigen Reihenfolge', async () => {
    let answer: SendResult = 'retry'
    const send = vi.fn<(action: Action) => Promise<SendResult>>(async () => answer)
    const box = new Outbox(storage, 'ich', send)
    box.add(check('1', true, 'a'))
    box.add(check('2', false, 'b'))
    await box.flush()
    expect(new Outbox(storage, 'ich', send).list()).toHaveLength(2)
    answer = 'ok'
    send.mockClear()
    await box.flush()
    expect(send.mock.calls.map(([a]) => a.id)).toEqual(['1', '2'])
    expect(box.list()).toEqual([])
  })
  it('sendet auch, was während des Sendens dazukommt, und jede Aktion nur einmal', async () => {
    const sent: string[] = []
    const box: Outbox = new Outbox(storage, 'ich', async (a) => {
      sent.push(a.id)
      if (a.id === '1') box.add(check('2', false, 'b'))
      return 'ok'
    })
    box.add(check('1', true, 'a'))
    await Promise.all([box.flush(), box.flush()])
    expect(sent).toEqual(['1', '2'])
  })
  it('meldet Abgelehntes und blockiert den Rest nicht', async () => {
    const box = new Outbox(storage, 'ich', async (a) => (a.id === '1' ? 'rejected' : 'ok'))
    box.add(check('1', true, 'a'))
    box.add(check('2', true, 'b'))
    expect((await box.flush()).map((a) => a.id)).toEqual(['1'])
    expect(box.list()).toEqual([])
  })
  it('trennt Konten und verkraftet kaputte Daten', () => {
    const send = async (): Promise<SendResult> => 'ok'
    new Outbox(storage, 'a', send).add(check('1', true, 'a'))
    expect(new Outbox(storage, 'b', send).list()).toEqual([])
    data.set('wir-zwei:outbox:b', '{kaputt')
    expect(new Outbox(storage, 'b', send).list()).toEqual([])
  })
})

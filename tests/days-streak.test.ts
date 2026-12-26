import { describe, expect, it } from 'vitest'
import { addDays, dayIn, mondayOf } from '../src/lib/days'
import { streakOn } from '../src/lib/streak'

describe('Tageswechsel', () => {
  it('richtet sich nach der Paar-Zeitzone, nicht nach dem Gerät', () => {
    const at = new Date('2026-12-26T23:30:00Z')
    expect(dayIn('Europe/Berlin', at)).toBe('2026-12-27')
    expect(dayIn('America/New_York', at)).toBe('2026-12-26')
  })
  it('wechselt genau um Mitternacht, im Winter wie im Sommer', () => {
    expect(dayIn('Europe/Berlin', new Date('2026-12-26T22:59:59Z'))).toBe('2026-12-26')
    expect(dayIn('Europe/Berlin', new Date('2026-12-26T23:00:00Z'))).toBe('2026-12-27')
    expect(dayIn('Europe/Berlin', new Date('2026-07-01T21:59:59Z'))).toBe('2026-07-01')
    expect(dayIn('Europe/Berlin', new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02')
  })
  it('verliert bei der Zeitumstellung und am Jahresende keinen Tag', () => {
    expect(dayIn('Europe/Berlin', new Date('2026-03-29T21:59:59Z'))).toBe('2026-03-29')
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('kennt den Montag, auch von einem Sonntag aus', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21')
    expect(mondayOf('2026-12-21')).toBe('2026-12-21')
  })
})

describe('Serie', () => {
  // 21.12.2026 ist ein Montag
  it('ist ohne gemeinsame Tage null', () => {
    expect(streakOn('2026-12-26', [])).toEqual({
      length: 0, restDays: [], restAvailable: true, todayDone: false,
    })
  })
  it('zählt Tage in Folge, der heutige darf noch offen sein', () => {
    const days = ['2026-12-23', '2026-12-24', '2026-12-25']
    expect(streakOn('2026-12-26', days)).toMatchObject({ length: 3, todayDone: false })
    expect(streakOn('2026-12-26', [...days, '2026-12-26'])).toMatchObject({ length: 4, todayDone: true })
  })
  it('zählt doppelte Einträge nur einmal', () => {
    expect(streakOn('2026-12-26', ['2026-12-26', '2026-12-26']).length).toBe(1)
  })
  it('fängt einen Ausfall pro Woche auf', () => {
    expect(streakOn('2026-12-26', ['2026-12-23', '2026-12-25'])).toEqual({
      length: 2, restDays: ['2026-12-24'], restAvailable: false, todayDone: false,
    })
  })
  it('endet beim zweiten Ausfall in derselben Woche', () => {
    expect(streakOn('2026-12-26', ['2026-12-21', '2026-12-23', '2026-12-25']).length).toBe(2)
    expect(streakOn('2026-12-26', ['2026-12-23']).length).toBe(0)
  })
  it('gibt jeder Woche einen eigenen Schontag', () => {
    // Sonntag und Montag fehlen, das sind zwei Wochen
    expect(streakOn('2026-12-22', ['2026-12-18', '2026-12-19', '2026-12-22']).length).toBe(3)
  })
  it('verbraucht vor dem allerersten Tag keinen Schontag', () => {
    expect(streakOn('2026-12-26', ['2026-12-25']).restAvailable).toBe(true)
  })
})

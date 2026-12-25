import { describe, expect, it } from 'vitest'
import { analyze, localTime, nightOf } from './analyze'
import { utcOffsetMinutes } from './time'

const at = (iso: string) => Date.parse(iso)
const local = (iso: string, zone: string) => {
  const { date, hour, minute, weekday } = localTime(at(iso), zone)
  return { date, hour, minute, weekday }
}

const SUN = 0
const MON = 1
const TUE = 2
const WED = 3
const THU = 4
const SAT = 6

// 2026: the EU changes clocks on the last Sunday of March (29th) and October (25th), both at 01:00 UTC.
describe('Europe/Berlin across the 2026 daylight saving changes', () => {
  const zone = 'Europe/Berlin'

  it('jumps from 01:59 to 03:00 in March', () => {
    expect(local('2026-03-28T22:59:00Z', zone)).toEqual({ date: '2026-03-28', hour: 23, minute: 59, weekday: SAT })
    expect(local('2026-03-29T00:59:59Z', zone)).toEqual({ date: '2026-03-29', hour: 1, minute: 59, weekday: SUN })
    expect(local('2026-03-29T01:00:00Z', zone)).toEqual({ date: '2026-03-29', hour: 3, minute: 0, weekday: SUN })
    expect(local('2026-03-29T22:00:00Z', zone)).toEqual({ date: '2026-03-30', hour: 0, minute: 0, weekday: MON })
  })

  it('repeats the 02:00 hour in October', () => {
    expect(local('2026-10-24T22:30:00Z', zone)).toEqual({ date: '2026-10-25', hour: 0, minute: 30, weekday: SUN })
    expect(local('2026-10-25T00:59:59Z', zone)).toEqual({ date: '2026-10-25', hour: 2, minute: 59, weekday: SUN })
    expect(local('2026-10-25T01:00:00Z', zone)).toEqual({ date: '2026-10-25', hour: 2, minute: 0, weekday: SUN })
    expect(local('2026-10-25T01:30:00Z', zone)).toEqual({ date: '2026-10-25', hour: 2, minute: 30, weekday: SUN })
    expect(local('2026-10-25T23:00:00Z', zone)).toEqual({ date: '2026-10-26', hour: 0, minute: 0, weekday: MON })
  })

  it('puts a late Saturday message after the March change on Sunday night', () => {
    expect(nightOf(localTime(at('2026-03-29T00:30:00Z'), zone))).toBe('2026-03-28')
    expect(nightOf(localTime(at('2026-03-29T16:00:00Z'), zone))).toBe('2026-03-29')
  })
})

describe('zones with a half-hour offset', () => {
  it('Asia/Kolkata is five and a half hours ahead all year', () => {
    expect(local('2026-06-15T18:29:00Z', 'Asia/Kolkata')).toEqual({ date: '2026-06-15', hour: 23, minute: 59, weekday: MON })
    expect(local('2026-06-15T18:31:00Z', 'Asia/Kolkata')).toEqual({ date: '2026-06-16', hour: 0, minute: 1, weekday: TUE })
    expect(local('2026-01-15T00:00:00Z', 'Asia/Kolkata')).toEqual({ date: '2026-01-15', hour: 5, minute: 30, weekday: THU })
  })

  it('Australia/Adelaide is 10:30 ahead in January and 9:30 ahead in July', () => {
    expect(local('2026-01-15T00:00:00Z', 'Australia/Adelaide')).toEqual({ date: '2026-01-15', hour: 10, minute: 30, weekday: THU })
    expect(local('2026-07-15T00:00:00Z', 'Australia/Adelaide')).toEqual({ date: '2026-07-15', hour: 9, minute: 30, weekday: WED })
  })

  it('Australia/Adelaide changes at 16:30 UTC on the Saturday before the first Sunday of April and October', () => {
    expect(local('2026-04-04T16:29:59Z', 'Australia/Adelaide')).toEqual({ date: '2026-04-05', hour: 2, minute: 59, weekday: SUN })
    expect(local('2026-04-04T16:30:00Z', 'Australia/Adelaide')).toEqual({ date: '2026-04-05', hour: 2, minute: 0, weekday: SUN })
    expect(local('2026-10-03T16:29:59Z', 'Australia/Adelaide')).toEqual({ date: '2026-10-04', hour: 1, minute: 59, weekday: SUN })
    expect(local('2026-10-03T16:30:00Z', 'Australia/Adelaide')).toEqual({ date: '2026-10-04', hour: 3, minute: 0, weekday: SUN })
  })
})

describe('the night rule', () => {
  const zone = 'Europe/Berlin'
  const night = (iso: string, z = zone) => nightOf(localTime(at(iso), z))

  it('starts at 18:00 and belongs to the evening it starts', () => {
    expect(night('2026-01-10T16:59:00Z')).toBeNull()
    expect(night('2026-01-10T17:00:00Z')).toBe('2026-01-10')
    expect(night('2026-01-10T22:59:00Z')).toBe('2026-01-10')
  })

  it('keeps 00:01 on Sunday in Saturday night', () => {
    expect(night('2026-01-10T23:01:00Z')).toBe('2026-01-10')
    expect(local('2026-01-10T23:01:00Z', zone)).toEqual({ date: '2026-01-11', hour: 0, minute: 1, weekday: SUN })
  })

  it('ends at 06:00', () => {
    expect(night('2026-01-11T04:59:00Z')).toBe('2026-01-10')
    expect(night('2026-01-11T05:00:00Z')).toBeNull()
  })

  it('reaches back across a month and a year', () => {
    expect(night('2026-03-01T01:00:00Z', 'UTC')).toBe('2026-02-28')
    expect(night('2026-01-01T00:30:00Z', 'UTC')).toBe('2025-12-31')
  })

  it('works in a half-hour zone', () => {
    expect(night('2026-06-15T18:29:00Z', 'Asia/Kolkata')).toBe('2026-06-15')
    expect(night('2026-06-15T18:31:00Z', 'Asia/Kolkata')).toBe('2026-06-15')
    expect(night('2026-06-16T00:29:00Z', 'Asia/Kolkata')).toBe('2026-06-15')
    expect(night('2026-06-16T00:30:00Z', 'Asia/Kolkata')).toBeNull()
  })
})

describe('the viewing time zone in an analysis', () => {
  const report = (...times: string[]) => ({
    chat_report: { conversations: [{ messages: times.map((time) => ({ time, type: 'Text', body: time })) }] },
  })

  it('moves the date range with the zone while the instants stay the same', () => {
    const reports = report('2026-03-28T23:30:00Z', '2026-10-24T23:30:00Z')
    const utc = analyze(reports, { timeZone: 'UTC' })
    const berlin = analyze(reports, { timeZone: 'Europe/Berlin' })
    const auckland = analyze(reports, { timeZone: 'Pacific/Auckland' })
    expect([utc.firstDate, utc.lastDate]).toEqual(['2026-03-28', '2026-10-24'])
    expect([berlin.firstDate, berlin.lastDate]).toEqual(['2026-03-29', '2026-10-25'])
    expect([auckland.firstDate, auckland.lastDate]).toEqual(['2026-03-29', '2026-10-25'])
    expect(berlin.timeZone).toBe('Europe/Berlin')
    expect([berlin.firstAt, berlin.lastAt]).toEqual([utc.firstAt, utc.lastAt])
  })

  it('gives the minutes east of UTC for the instant itself, so daylight saving is counted', () => {
    // Berlin goes back at 01:00Z on 27 October 2024: 00:30Z is still summer time (UTC+2), 01:30Z is winter time (UTC+1).
    expect(utcOffsetMinutes(at('2024-10-27T00:30:00Z'), 'Europe/Berlin')).toBe(120)
    expect(utcOffsetMinutes(at('2024-10-27T01:30:00Z'), 'Europe/Berlin')).toBe(60)
    expect(utcOffsetMinutes(at('2024-05-01T12:00:00Z'), 'UTC')).toBe(0)
    expect(utcOffsetMinutes(at('2024-05-01T12:00:00Z'), 'Asia/Kolkata')).toBe(330)
    expect(utcOffsetMinutes(at('2024-05-01T12:00:00Z'), 'America/New_York')).toBe(-240)
    expect(utcOffsetMinutes(at('2024-01-01T12:00:00Z'), 'America/New_York')).toBe(-300)
  })

  it('has no dates for an export with no messages', () => {
    expect(analyze({ chat_report: { conversations: [] } }, { timeZone: 'Asia/Kolkata' })).toMatchObject({ firstDate: null, lastDate: null })
  })
})

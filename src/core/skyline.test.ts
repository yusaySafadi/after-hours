import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { demoExport } from './demo'
import { localise } from './local'
import type { ChatModel } from './normalise'
import { defaultYear, demoSkyline, skyline, skylineYears, slotsFor, stepWeek, weeksOfYear, yearView } from './skyline'
import { timeline } from './timeline'

const at = (iso: string) => Date.parse(iso)
const text = (iso: string) => ({ at: at(iso), type: 'Text' as const })

// n messages one minute apart from the given start.
const run = (iso: string, n: number) => Array.from({ length: n }, (_, i) => ({ at: at(iso) + i * 60_000, type: 'Text' as const }))

const build = (model: ChatModel, zone: string) => {
  const { conversations } = localise(model, zone)
  return skyline(conversations, timeline(conversations, [], zone).week)
}

// Hand-worked, UTC. Weeks start on a Monday. Every message below is at 22:xx, so it is a night message, except the two single day messages.
//   week 2026-03-09 partial: 1 message (Wed 11 March 10:00, the first message in the export)
//   week 2026-03-16 full:    60 messages (all A, all at night)
//   week 2026-03-23 full:    20 messages (A 16, B 4), all at night
//   week 2026-03-30 full:    10 messages (A 5, B 5), all at night
//   week 2026-04-06 partial: 1 message (Mon 6 April 10:00, the last message in the export)
// The tallest week has 60 messages, so heights are 1/60, 60/60, 20/60 and 10/60 of 100 units, never under 7.
// 100 units hold floor((100 - 3) / 4) = 24 windows, 33.33 hold 7, 16.67 hold 3, 7 hold 1.
// One window per night message would need 60 > 24, 20 > 7 and 10 > 3 windows, so the shared scale is the largest of
// ceil(60 / 24) = 3, ceil(20 / 7) = 3 and ceil(10 / 3) = 4, which is 4 messages per window.
const city: ChatModel = {
  conversations: [
    { messages: [text('2026-03-11T10:00:00Z'), ...run('2026-03-17T22:00:00Z', 60), ...run('2026-03-24T22:00:00Z', 16), ...run('2026-03-31T22:00:00Z', 5), text('2026-04-06T10:00:00Z')] },
    { messages: [...run('2026-03-24T22:30:00Z', 4), ...run('2026-03-31T22:30:00Z', 5)] },
  ],
}

describe('skyline', () => {
  it('gives every building the same window scale and never more windows than fit', () => {
    const { buildings, perWindow } = build(city, 'UTC')
    expect(perWindow).toBe(4)
    expect(buildings.map((b) => [b.start, b.state, b.messages, b.night, b.conversations, b.windows])).toEqual([
      ['2026-03-09', 'partial', 1, 0, 1, 0],
      ['2026-03-16', 'full', 60, 60, 1, 15],
      ['2026-03-23', 'full', 20, 20, 2, 5],
      ['2026-03-30', 'full', 10, 10, 2, 3],
      ['2026-04-06', 'partial', 1, 0, 1, 0],
    ])
    expect(buildings.map((b) => b.height)).toEqual([7, 100, 100 / 3, 100 / 6, 7])
    expect(slotsFor(100)).toBe(24)
    expect(slotsFor(100 / 3)).toBe(7)
    expect(slotsFor(100 / 6)).toBe(3)
    expect(slotsFor(7)).toBe(1)
    for (const b of buildings) expect(b.windows).toBeLessThanOrEqual(slotsFor(b.height))
  })

  it('hangs the moon over the busiest complete week', () => {
    expect(build(city, 'UTC').busiest).toBe('2026-03-16')
  })

  it('never gives a taller partial week the moon, and still draws it to the shared scale', () => {
    // A partial first week of 80 messages (Wed 11 March, all at night) is taller than every complete week.
    const model: ChatModel = {
      conversations: [{ messages: [...run('2026-03-11T22:00:00Z', 80), ...run('2026-03-17T22:00:00Z', 60), ...run('2026-03-24T22:00:00Z', 20), text('2026-04-01T10:00:00Z')] }],
    }
    const { buildings, busiest } = build(model, 'UTC')
    expect(buildings[0]).toMatchObject({ start: '2026-03-09', state: 'partial', messages: 80, height: 100 })
    expect(buildings[1]).toMatchObject({ start: '2026-03-16', state: 'full', messages: 60, height: 75 })
    expect(busiest).toBe('2026-03-16')
  })

  it('names no busiest week when fewer than two weeks are complete', () => {
    const model: ChatModel = { conversations: [{ messages: [text('2026-03-11T10:00:00Z'), ...run('2026-03-17T22:00:00Z', 6), text('2026-03-24T10:00:00Z')] }] }
    const { buildings, busiest } = build(model, 'UTC')
    expect(buildings.filter((b) => b.state === 'full')).toHaveLength(1)
    expect(busiest).toBeNull()
  })

  it('uses one window per message while they all fit', () => {
    const model: ChatModel = { conversations: [{ messages: [text('2026-03-11T10:00:00Z'), ...run('2026-03-17T22:00:00Z', 4), ...run('2026-03-24T22:00:00Z', 2), text('2026-04-01T10:00:00Z')] }] }
    const { perWindow, buildings } = build(model, 'UTC')
    expect(perWindow).toBe(1)
    expect(buildings[1].windows).toBe(4)
  })

  it('moves a message across a week boundary with daylight saving, not a fixed offset', () => {
    // Clocks in Berlin went forward at 01:00 UTC on Sunday 29 March 2026, so Berlin is UTC+2 afterwards.
    //   2026-03-29T00:30Z is 01:30 CET, Sunday, night      (week of 23 March)
    //   2026-03-29T10:00Z is 12:00 CEST, Sunday, day       (week of 23 March)
    //   2026-03-29T17:30Z is 19:30 CEST, Sunday, night     (week of 23 March)
    //   2026-03-29T22:30Z is 00:30 CEST, Monday, night     (week of 30 March), but 22:30 Sunday in UTC
    const model: ChatModel = { conversations: [{ messages: [text('2026-03-29T00:30:00Z'), text('2026-03-29T10:00:00Z'), text('2026-03-29T17:30:00Z'), text('2026-03-29T22:30:00Z')] }] }
    expect(build(model, 'Europe/Berlin').buildings.map((b) => [b.start, b.messages, b.night])).toEqual([
      ['2026-03-23', 3, 2],
      ['2026-03-30', 1, 1],
    ])
    // In UTC the 17:30 message is still daytime and the last one is Sunday night.
    expect(build(model, 'UTC').buildings.map((b) => [b.start, b.messages, b.night])).toEqual([['2026-03-23', 4, 2]])
  })

  it('draws the made-up demo with every message in exactly one building', () => {
    const { buildings, perWindow, busiest } = demoSkyline('UTC')
    expect(buildings.reduce((sum, b) => sum + b.messages, 0)).toBe(analyze({ chat_report: demoExport().chat_report }, { timeZone: 'UTC' }).totalMessages)
    for (const b of buildings) {
      expect(b.night).toBeLessThanOrEqual(b.messages)
      expect(b.windows).toBeLessThanOrEqual(slotsFor(b.height))
    }
    expect(perWindow).toBeGreaterThanOrEqual(1)
    const peak = buildings.find((b) => b.start === busiest)!
    expect(peak.state).toBe('full')
    for (const b of buildings) if (b.state === 'full') expect(b.messages).toBeLessThanOrEqual(peak.messages)
  })
})

// Hand-worked, UTC, across New Year. A week belongs to the year of its Monday.
//   2024-12-09 partial: 1 message  (Wed 11 Dec 10:00, the first in the export)
//   2024-12-16 full:    3 messages (Tue 17 Dec)
//   2024-12-23 full:    5 messages (Tue 24 Dec)
//   2024-12-30 full:    2 messages (Tue 31 Dec 23:30 and Thu 2 Jan 10:00), so a week of 2024 that reaches into 2025
//   2025-01-06 full:    7 messages (Tue 7 Jan)
//   2025-01-13 partial: 1 message  (Wed 15 Jan 10:00, the last in the export)
// 1 January 2024 was a Monday, so 2024 has Mondays 1 Jan to 30 Dec, which is 53. 1 January 2025 was a Wednesday, so 2025
// starts on Monday 6 January and runs to Monday 29 December, which is 52.
const newYear: ChatModel = {
  conversations: [
    {
      messages: [text('2024-12-11T10:00:00Z'), ...run('2024-12-17T10:00:00Z', 3), ...run('2024-12-24T10:00:00Z', 5), text('2024-12-31T23:30:00Z'), text('2025-01-02T10:00:00Z'), ...run('2025-01-07T10:00:00Z', 7), text('2025-01-15T10:00:00Z')],
    },
  ],
}

describe('skyline by year', () => {
  it('gives each year the Mondays that fall inside it', () => {
    const y2024 = weeksOfYear(2024)
    expect(y2024).toHaveLength(53)
    expect([y2024[0], y2024[1], y2024.at(-1)]).toEqual(['2024-01-01', '2024-01-08', '2024-12-30'])
    const y2025 = weeksOfYear(2025)
    expect(y2025).toHaveLength(52)
    expect([y2025[0], y2025.at(-1)]).toEqual(['2025-01-06', '2025-12-29'])
    expect(weeksOfYear(2026)).toHaveLength(52)
    expect(weeksOfYear(2023)[0]).toBe('2023-01-02')
  })

  it('lists the years the export reaches and defaults to the year of the busiest complete week', () => {
    const data = build(newYear, 'UTC')
    expect(skylineYears(data)).toEqual([2024, 2025])
    expect(data.busiest).toBe('2025-01-06')
    expect(defaultYear(data)).toBe(2025)
  })

  it('puts the week that reaches into January in the year of its Monday', () => {
    const data = build(newYear, 'UTC')
    const last2024 = yearView(data, 2024).buildings.at(-1)!
    expect([last2024.start, last2024.state, last2024.messages]).toEqual(['2024-12-30', 'full', 2])
    expect(yearView(data, 2025).buildings[0].start).toBe('2025-01-06')
  })

  it('draws weeks outside the export as empty lots, never as zero, and keeps the slot count for the whole year', () => {
    const view = yearView(build(newYear, 'UTC'), 2024)
    expect(view.buildings).toHaveLength(53)
    expect(view.buildings.slice(0, 2).map((b) => [b.start, b.state, b.messages, b.height, b.windows])).toEqual([
      ['2024-01-01', 'outside', 0, 0, 0],
      ['2024-01-08', 'outside', 0, 0, 0],
    ])
    expect(view.buildings.filter((b) => b.state !== 'outside').map((b) => b.start)).toEqual(['2024-12-09', '2024-12-16', '2024-12-23', '2024-12-30'])
  })

  it('hangs the moon over the busiest complete week of each year', () => {
    const data = build(newYear, 'UTC')
    expect(yearView(data, 2024).busiest).toBe('2024-12-23')
    expect(yearView(data, 2025).busiest).toBe('2025-01-06')
  })

  it('never gives a partial week the moon, even when it is the tallest of its year', () => {
    const model: ChatModel = {
      conversations: [{ messages: [...run('2024-12-11T10:00:00Z', 9), ...run('2024-12-17T10:00:00Z', 3), ...run('2024-12-24T10:00:00Z', 5), ...run('2024-12-31T10:00:00Z', 2), ...run('2025-01-07T10:00:00Z', 4), text('2025-01-15T10:00:00Z')] }],
    }
    const data = build(model, 'UTC')
    expect(yearView(data, 2024).buildings.find((b) => b.start === '2024-12-09')).toMatchObject({ state: 'partial', messages: 9 })
    expect(yearView(data, 2024).busiest).toBe('2024-12-23')
  })

  it('gives a year with no complete week no moon and no busiest, and the earlier week wins a tie', () => {
    const data = build(newYear, 'UTC')
    expect(yearView(data, 2030).busiest).toBeNull()
    const tied: ChatModel = { conversations: [{ messages: [text('2025-03-05T10:00:00Z'), ...run('2025-03-11T10:00:00Z', 4), ...run('2025-03-18T10:00:00Z', 4), text('2025-03-26T10:00:00Z')] }] }
    expect(yearView(build(tied, 'UTC'), 2025).busiest).toBe('2025-03-10')
  })

  it('keeps one window scale for every year', () => {
    const data = build(newYear, 'UTC')
    expect(yearView(data, 2024).perWindow).toBe(data.perWindow)
    expect(yearView(data, 2025).perWindow).toBe(data.perWindow)
  })

  it('counts a Berlin week with the daylight saving change by local date', () => {
    // Berlin clocks went forward on Sunday 29 March 2026, so 22:30 UTC that day is 00:30 on Monday 30 March.
    const model: ChatModel = { conversations: [{ messages: [text('2026-03-29T00:30:00Z'), text('2026-03-29T10:00:00Z'), text('2026-03-29T17:30:00Z'), text('2026-03-29T22:30:00Z')] }] }
    const view = yearView(build(model, 'Europe/Berlin'), 2026)
    expect(view.buildings).toHaveLength(52)
    expect([view.buildings[0].start, view.buildings.at(-1)!.start]).toEqual(['2026-01-05', '2026-12-28'])
    expect(view.buildings.filter((b) => b.state !== 'outside').map((b) => [b.start, b.messages, b.night])).toEqual([
      ['2026-03-23', 3, 2],
      ['2026-03-30', 1, 1],
    ])
  })

  it('steps one week and crosses into the next or previous year at the edges', () => {
    const data = build(newYear, 'UTC')
    expect(stepWeek(data, '2024-12-23', 1)).toBe('2024-12-30')
    expect(stepWeek(data, '2024-12-30', 1)).toBe('2025-01-06')
    expect(stepWeek(data, '2025-01-06', -1)).toBe('2024-12-30')
    expect(stepWeek(data, '2024-01-01', -1)).toBe('2024-01-01')
    expect(stepWeek(data, '2025-12-29', 1)).toBe('2025-12-29')
  })
})

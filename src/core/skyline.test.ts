import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { demoExport } from './demo'
import { localise } from './local'
import type { ChatModel } from './normalise'
import { demoSkyline, skyline, slotsFor } from './skyline'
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

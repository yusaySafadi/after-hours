import { describe, expect, it } from 'vitest'
import { localise } from './local'
import type { ChatModel, Coverage } from './normalise'
import { timeline as timelineOf } from './timeline'

const at = (iso: string) => Date.parse(iso)
const timeline = (chat: ChatModel, others: Coverage[], zone: string) => timelineOf(localise(chat, zone).conversations, others, zone).month

// Hand-worked, two conversations. Messages in UTC:
//   A 2025-11-10T12:00Z   B 2025-11-30T23:30Z   C 2026-01-15T10:00Z
//   D 2026-01-31T23:30Z   E 2026-03-04T09:00Z   F 2026-03-04T09:00Z (other conversation)
// The login report runs 2025-09-20T08:00Z to 2026-05-02T08:00Z, so the drawn span is September 2025 to May 2026.
// Chat coverage is 10 November 2025 to 4 March 2026 in both zones tested here.
const model: ChatModel = {
  conversations: [
    { messages: [{ at: at('2025-11-10T12:00:00Z'), type: 'Text' }, { at: at('2025-11-30T23:30:00Z'), type: 'Text' }, { at: at('2026-01-15T10:00:00Z'), type: null }] },
    { messages: [{ at: at('2026-01-31T23:30:00Z'), type: 'Text' }, { at: at('2026-03-04T09:00:00Z'), type: 'Album' }, { at: at('2026-03-04T09:00:00Z'), type: 'Text' }] },
  ],
}
const others: Coverage[] = [
  { report: 'location_report', state: 'missing', first: null, last: null },
  { report: 'login_report', state: 'read', first: at('2025-09-20T08:00:00Z'), last: at('2026-05-02T08:00:00Z') },
  { report: 'right_now_report', state: 'unreadable', first: null, last: null },
]

describe('timeline', () => {
  it('counts calendar months in UTC and marks outside and partial months', () => {
    expect(timeline(model, others, 'UTC')).toEqual([
      { start: '2025-09-01', count: 0, state: 'outside' },
      { start: '2025-10-01', count: 0, state: 'outside' },
      { start: '2025-11-01', count: 2, state: 'partial' },
      { start: '2025-12-01', count: 0, state: 'full' },
      { start: '2026-01-01', count: 2, state: 'full' },
      { start: '2026-02-01', count: 0, state: 'full' },
      { start: '2026-03-01', count: 2, state: 'partial' },
      { start: '2026-04-01', count: 0, state: 'outside' },
      { start: '2026-05-01', count: 0, state: 'outside' },
    ])
  })

  it('moves messages across a month boundary with the viewing time zone', () => {
    // Berlin is UTC+1 in winter: B is 00:30 on 1 December and D is 00:30 on 1 February.
    expect(timeline(model, others, 'Europe/Berlin')).toEqual([
      { start: '2025-09-01', count: 0, state: 'outside' },
      { start: '2025-10-01', count: 0, state: 'outside' },
      { start: '2025-11-01', count: 1, state: 'partial' },
      { start: '2025-12-01', count: 1, state: 'full' },
      { start: '2026-01-01', count: 1, state: 'full' },
      { start: '2026-02-01', count: 1, state: 'full' },
      { start: '2026-03-01', count: 2, state: 'partial' },
      { start: '2026-04-01', count: 0, state: 'outside' },
      { start: '2026-05-01', count: 0, state: 'outside' },
    ])
  })

  it('moves the edge of coverage, and so which month is partial, with the zone', () => {
    const edge: ChatModel = {
      conversations: [{ messages: [{ at: at('2026-03-01T10:00:00Z'), type: 'Text' }, { at: at('2026-03-31T23:30:00Z'), type: 'Text' }] }],
    }
    expect(timeline(edge, [], 'UTC')).toEqual([{ start: '2026-03-01', count: 2, state: 'full' }])
    // 23:30Z on 31 March is 01:30 on 1 April in Berlin (UTC+2 by then), so April is a partial month of one day.
    expect(timeline(edge, [], 'Europe/Berlin')).toEqual([
      { start: '2026-03-01', count: 1, state: 'full' },
      { start: '2026-04-01', count: 1, state: 'partial' },
    ])
  })

  it('counts a month that starts and ends the coverage as partial on both sides', () => {
    const one: ChatModel = {
      conversations: [{ messages: [{ at: at('2024-02-10T10:00:00Z'), type: 'Text' }, { at: at('2024-02-20T10:00:00Z'), type: 'Text' }] }],
    }
    expect(timeline(one, [], 'UTC')).toEqual([{ start: '2024-02-01', count: 2, state: 'partial' }])
  })

  it('crosses a year and handles a leap February as a full month', () => {
    const leap: ChatModel = {
      conversations: [{ messages: [{ at: at('2023-12-01T00:00:00Z'), type: 'Text' }, { at: at('2024-02-29T23:59:00Z'), type: 'Text' }] }],
    }
    expect(timeline(leap, [], 'UTC')).toEqual([
      { start: '2023-12-01', count: 1, state: 'full' },
      { start: '2024-01-01', count: 0, state: 'full' },
      { start: '2024-02-01', count: 1, state: 'full' },
    ])
  })

  it('ignores other-report dates before 2009 or more than a year after the last message', () => {
    const one: ChatModel = {
      conversations: [{ messages: [{ at: at('2026-03-04T09:00:00Z'), type: 'Text' }] }],
    }
    const stray: Coverage[] = [
      { report: 'login_report', state: 'read', first: at('1970-01-01T00:00:00Z'), last: at('2026-03-20T08:00:00Z') },
      { report: 'location_report', state: 'read', first: at('2026-03-01T08:00:00Z'), last: at('2100-06-01T00:00:00Z') },
    ]
    expect(timeline(one, stray, 'UTC')).toEqual([{ start: '2026-03-01', count: 1, state: 'partial' }])
    const edge: Coverage[] = [{ report: 'login_report', state: 'read', first: at('2009-01-01T00:00:00Z'), last: at('2027-03-04T09:00:00Z') }]
    expect(timeline(one, edge, 'UTC')).toHaveLength(219)
  })

  it('draws no timeline for an empty chat even when other reports have coverage', () => {
    expect(timeline({ conversations: [{ messages: [] }] }, others, 'UTC')).toEqual([])
  })

  it('sums to the total and is empty with no messages', () => {
    for (const zone of ['UTC', 'Europe/Berlin', 'Pacific/Kiritimati']) {
      expect(timeline(model, others, zone).reduce((sum, m) => sum + m.count, 0)).toBe(6)
    }
    expect(timeline({ conversations: [] }, others, 'UTC')).toEqual([])
  })
})

describe('timeline at week and day zoom', () => {
  const both = (chat: ChatModel, others: Coverage[], zone: string) => timelineOf(localise(chat, zone).conversations, others, zone)

  // Weeks run Monday to Sunday. The drawn span is Saturday 20 September 2025 to Saturday 2 May 2026, which is
  // Monday 15 September 2025 to Monday 27 April 2026: 224 days from first Monday to last, so 33 weeks, and 225 days.
  it('draws weeks from Monday and marks the week where coverage ends as partial', () => {
    const { week, day } = both(model, others, 'UTC')
    expect(week).toHaveLength(33)
    expect(day).toHaveLength(225)
    const byStart = (start: string) => week.find((w) => w.start === start)
    expect(week[0]).toEqual({ start: '2025-09-15', count: 0, state: 'outside' })
    expect(byStart('2025-11-03')).toEqual({ start: '2025-11-03', count: 0, state: 'outside' })
    expect(byStart('2025-11-10')).toEqual({ start: '2025-11-10', count: 1, state: 'full' })
    expect(byStart('2025-11-24')).toEqual({ start: '2025-11-24', count: 1, state: 'full' })
    expect(byStart('2026-01-12')).toEqual({ start: '2026-01-12', count: 1, state: 'full' })
    expect(byStart('2026-01-26')).toEqual({ start: '2026-01-26', count: 1, state: 'full' })
    expect(byStart('2026-03-02')).toEqual({ start: '2026-03-02', count: 2, state: 'partial' })
    expect(byStart('2026-03-09')).toEqual({ start: '2026-03-09', count: 0, state: 'outside' })
    expect(week[32]).toEqual({ start: '2026-04-27', count: 0, state: 'outside' })
  })

  it('marks the weeks at both edges of a coverage that starts and ends midweek', () => {
    const edge: ChatModel = {
      conversations: [{ messages: [{ at: at('2026-03-04T10:00:00Z'), type: 'Text' }, { at: at('2026-03-13T10:00:00Z'), type: 'Text' }] }],
    }
    const { week, day } = both(edge, [], 'UTC')
    expect(week).toEqual([
      { start: '2026-03-02', count: 1, state: 'partial' },
      { start: '2026-03-09', count: 1, state: 'partial' },
    ])
    expect(day).toHaveLength(10)
    expect(day[0]).toEqual({ start: '2026-03-04', count: 1, state: 'full' })
    expect(day[1]).toEqual({ start: '2026-03-05', count: 0, state: 'full' })
    expect(day[9]).toEqual({ start: '2026-03-13', count: 1, state: 'full' })
  })

  it('counts and marks single days, with days outside coverage unknown', () => {
    const { day } = both(model, others, 'UTC')
    const byStart = (start: string) => day.find((d) => d.start === start)
    expect(byStart('2025-11-09')).toEqual({ start: '2025-11-09', count: 0, state: 'outside' })
    expect(byStart('2025-11-10')).toEqual({ start: '2025-11-10', count: 1, state: 'full' })
    expect(byStart('2025-11-11')).toEqual({ start: '2025-11-11', count: 0, state: 'full' })
    expect(byStart('2026-03-04')).toEqual({ start: '2026-03-04', count: 2, state: 'full' })
    expect(byStart('2026-03-05')).toEqual({ start: '2026-03-05', count: 0, state: 'outside' })
    expect(day.some((d) => d.state === 'partial')).toBe(false)
  })

  it('moves a Sunday night message into the next week with the viewing time zone', () => {
    // B is Sunday 30 November 23:30Z, which is 00:30 on Monday 1 December in Berlin (UTC+1).
    const utc = both(model, others, 'UTC').week
    const berlin = both(model, others, 'Europe/Berlin').week
    expect(utc.find((w) => w.start === '2025-11-24')?.count).toBe(1)
    expect(utc.find((w) => w.start === '2025-12-01')?.count).toBe(0)
    expect(berlin.find((w) => w.start === '2025-11-24')?.count).toBe(0)
    expect(berlin.find((w) => w.start === '2025-12-01')?.count).toBe(1)
  })

  it('sums to the total at every zoom, for every zone', () => {
    let seed = 7
    const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
    for (let round = 0; round < 25; round++) {
      const messages = Array.from({ length: 1 + Math.floor(random() * 60) }, () => ({
        at: Date.UTC(2023, 0, 1) + Math.floor(random() * 900 * 86_400_000),
        type: 'Text' as const,
      }))
      for (const zone of ['UTC', 'Europe/Berlin', 'Asia/Kolkata', 'Pacific/Kiritimati']) {
        const result = both({ conversations: [{ messages }] }, [], zone)
        for (const zoom of ['day', 'week', 'month'] as const) {
          expect(result[zoom].reduce((sum, p) => sum + p.count, 0)).toBe(messages.length)
        }
      }
    }
  })
})

import { describe, expect, it } from 'vitest'
import { localise } from './local'
import type { ChatModel, Coverage } from './normalise'
import { timeline as timelineOf } from './timeline'

const at = (iso: string) => Date.parse(iso)
const timeline = (chat: ChatModel, others: Coverage[], zone: string) => timelineOf(localise(chat, zone).conversations, others, zone)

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
      { month: '2025-09', count: 0, state: 'outside' },
      { month: '2025-10', count: 0, state: 'outside' },
      { month: '2025-11', count: 2, state: 'partial' },
      { month: '2025-12', count: 0, state: 'full' },
      { month: '2026-01', count: 2, state: 'full' },
      { month: '2026-02', count: 0, state: 'full' },
      { month: '2026-03', count: 2, state: 'partial' },
      { month: '2026-04', count: 0, state: 'outside' },
      { month: '2026-05', count: 0, state: 'outside' },
    ])
  })

  it('moves messages across a month boundary with the viewing time zone', () => {
    // Berlin is UTC+1 in winter: B is 00:30 on 1 December and D is 00:30 on 1 February.
    expect(timeline(model, others, 'Europe/Berlin')).toEqual([
      { month: '2025-09', count: 0, state: 'outside' },
      { month: '2025-10', count: 0, state: 'outside' },
      { month: '2025-11', count: 1, state: 'partial' },
      { month: '2025-12', count: 1, state: 'full' },
      { month: '2026-01', count: 1, state: 'full' },
      { month: '2026-02', count: 1, state: 'full' },
      { month: '2026-03', count: 2, state: 'partial' },
      { month: '2026-04', count: 0, state: 'outside' },
      { month: '2026-05', count: 0, state: 'outside' },
    ])
  })

  it('moves the edge of coverage, and so which month is partial, with the zone', () => {
    const edge: ChatModel = {
      conversations: [{ messages: [{ at: at('2026-03-01T10:00:00Z'), type: 'Text' }, { at: at('2026-03-31T23:30:00Z'), type: 'Text' }] }],
    }
    expect(timeline(edge, [], 'UTC')).toEqual([{ month: '2026-03', count: 2, state: 'full' }])
    // 23:30Z on 31 March is 01:30 on 1 April in Berlin (UTC+2 by then), so April is a partial month of one day.
    expect(timeline(edge, [], 'Europe/Berlin')).toEqual([
      { month: '2026-03', count: 1, state: 'full' },
      { month: '2026-04', count: 1, state: 'partial' },
    ])
  })

  it('counts a month that starts and ends the coverage as partial on both sides', () => {
    const one: ChatModel = {
      conversations: [{ messages: [{ at: at('2024-02-10T10:00:00Z'), type: 'Text' }, { at: at('2024-02-20T10:00:00Z'), type: 'Text' }] }],
    }
    expect(timeline(one, [], 'UTC')).toEqual([{ month: '2024-02', count: 2, state: 'partial' }])
  })

  it('crosses a year and handles a leap February as a full month', () => {
    const leap: ChatModel = {
      conversations: [{ messages: [{ at: at('2023-12-01T00:00:00Z'), type: 'Text' }, { at: at('2024-02-29T23:59:00Z'), type: 'Text' }] }],
    }
    expect(timeline(leap, [], 'UTC')).toEqual([
      { month: '2023-12', count: 1, state: 'full' },
      { month: '2024-01', count: 0, state: 'full' },
      { month: '2024-02', count: 1, state: 'full' },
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
    expect(timeline(one, stray, 'UTC')).toEqual([{ month: '2026-03', count: 1, state: 'partial' }])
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

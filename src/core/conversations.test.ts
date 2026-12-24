import { describe, expect, it } from 'vitest'
import { conversationRows as rowsOf, rowsInHour, sortRows, spanText } from './conversations'
import { localise } from './local'
import type { ChatModel } from './normalise'

const at = (iso: string) => Date.parse(iso)
const conversationRows = (chat: ChatModel, zone: string) => rowsOf(localise(chat, zone).conversations)
const m = (iso: string) => ({ at: at(iso), type: 'Text' as const })

// Worked out by hand. Messages are deliberately out of order inside a conversation.
// Key 0: 3 messages, first 2024-03-30T23:30Z, last 2024-03-31T01:30Z, span 2 h = 7200000 ms.
// Key 1: 1 message at 2024-01-10T12:00Z, span 0.
// Key 2: empty, never listed.
// Key 3: 5 messages, first 2024-02-01T08:00Z, last 2024-02-03T10:05Z, span 2 days 2 h 5 min = 180300000 ms.
// In Europe/Berlin (UTC+1 in winter, UTC+2 from 2024-03-31 03:00 local) key 0 starts 2024-03-31 00:30,
// a different day from its UTC date 2024-03-30.
const model = {
  conversations: [
    { messages: [m('2024-03-31T01:30:00Z'), m('2024-03-30T23:30:00Z'), m('2024-03-31T00:00:00Z')] },
    { messages: [m('2024-01-10T12:00:00Z')] },
    { messages: [] },
    {
      messages: [
        m('2024-02-01T08:00:00Z'),
        m('2024-02-03T10:05:00Z'),
        m('2024-02-01T09:00:00Z'),
        m('2024-02-02T09:00:00Z'),
        m('2024-02-01T08:30:00Z'),
      ],
    },
  ],
}

describe('conversationRows', () => {
  it('gives each non-empty conversation its start, size and span in UTC', () => {
    expect(conversationRows(model, 'UTC')).toEqual([
      { key: 0, startAt: at('2024-03-30T23:30:00Z'), startDate: '2024-03-30', startTime: '23:30', size: 3, spanMs: 7200000 },
      { key: 1, startAt: at('2024-01-10T12:00:00Z'), startDate: '2024-01-10', startTime: '12:00', size: 1, spanMs: 0 },
      { key: 3, startAt: at('2024-02-01T08:00:00Z'), startDate: '2024-02-01', startTime: '08:00', size: 5, spanMs: 180300000 },
    ])
  })

  it('shows the start in the viewing time zone, which can fall on another date', () => {
    const rows = conversationRows(model, 'Europe/Berlin')
    expect(rows.map((r) => [r.key, r.startDate, r.startTime])).toEqual([
      [0, '2024-03-31', '00:30'],
      [1, '2024-01-10', '13:00'],
      [3, '2024-02-01', '09:00'],
    ])
    expect(rows.map((r) => r.size)).toEqual([3, 1, 5])
  })

  it('carries nothing but start, size and span', () => {
    expect(Object.keys(conversationRows(model, 'UTC')[0]).sort()).toEqual(['key', 'size', 'spanMs', 'startAt', 'startDate', 'startTime'])
  })
})

describe('sortRows', () => {
  const rows = conversationRows(model, 'UTC')
  const keys = (key: 'size' | 'span' | 'start', direction: 'asc' | 'desc') => sortRows(rows, key, direction).map((r) => r.key)

  it('sorts by size', () => {
    expect(keys('size', 'desc')).toEqual([3, 0, 1])
    expect(keys('size', 'asc')).toEqual([1, 0, 3])
  })

  it('sorts by span', () => {
    expect(keys('span', 'desc')).toEqual([3, 0, 1])
    expect(keys('span', 'asc')).toEqual([1, 0, 3])
  })

  it('sorts by start, newest first when descending', () => {
    expect(keys('start', 'desc')).toEqual([0, 3, 1])
    expect(keys('start', 'asc')).toEqual([1, 3, 0])
  })

  it('breaks ties by start then key in the direction of the sort and leaves the input alone', () => {
    const tied = [
      { key: 7, startAt: 200, startDate: '', startTime: '', size: 2, spanMs: 0 },
      { key: 5, startAt: 100, startDate: '', startTime: '', size: 2, spanMs: 0 },
      { key: 9, startAt: 100, startDate: '', startTime: '', size: 2, spanMs: 0 },
    ]
    expect(sortRows(tied, 'size', 'desc').map((r) => r.key)).toEqual([7, 9, 5])
    expect(sortRows(tied, 'size', 'asc').map((r) => r.key)).toEqual([5, 9, 7])
    expect(tied.map((r) => r.key)).toEqual([7, 5, 9])
  })
})

describe('spanText', () => {
  it.each([
    [0, 'Under a minute'],
    [59_999, 'Under a minute'],
    [60_000, '1 min'],
    [2_700_000, '45 min'],
    [7_200_000, '2 h 0 min'],
    [12_000_000, '3 h 20 min'],
    [86_400_000, '1 day 0 h'],
    [180_300_000, '2 days 2 h'],
  ])('writes %i ms as %s', (ms, text) => {
    expect(spanText(ms)).toBe(text)
  })
})

describe('rowsInHour', () => {
  const rows = conversationRows(model, 'UTC')

  it('keeps only conversations with a message in the hour and gives each its count', () => {
    expect(rowsInHour(rows, { 0: 2, 3: 1 }).map((r) => [r.key, r.inHour])).toEqual([
      [0, 2],
      [3, 1],
    ])
  })

  it('sorts by the count in the hour, ties by start then key', () => {
    const inHour = rowsInHour(rows, { 0: 1, 1: 4, 3: 1 })
    expect(sortRows(inHour, 'hour', 'desc').map((r) => r.key)).toEqual([1, 0, 3])
    expect(sortRows(inHour, 'hour', 'asc').map((r) => r.key)).toEqual([3, 0, 1])
  })
})

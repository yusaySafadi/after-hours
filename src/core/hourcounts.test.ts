import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { hourCounts } from './heatmap'
import { localise } from './local'

const m = (iso: string) => ({ at: Date.parse(iso), type: 'Text' as const })

// Worked out by hand. Berlin is UTC+1 until 01:00 UTC on Sunday 2024-03-31, then UTC+2, so 02:00 to 02:59 never happens there.
// 2024-01-01 is a Monday and 2024-03-30 a Saturday. Rows count from Monday = 0, so Saturday = 5 and Sunday = 6.
//
// Key  UTC time              UTC cell      Berlin local        Berlin cell
// 0    2024-01-01 09:00      Mon 9         Mon 10:00           Mon 10
// 0    2024-01-01 09:30      Mon 9         Mon 10:30           Mon 10
// 0    2024-03-30 23:30      Sat 23        Sun 00:30           Sun 0
// 1    2024-01-01 09:45      Mon 9         Mon 10:45           Mon 10
// 1    2024-03-31 01:30      Sun 1         Sun 03:30 (CEST)    Sun 3
// 2    (empty)
// 3    2024-03-31 00:30      Sun 0         Sun 01:30           Sun 1
// 3    2024-03-31 00:50      Sun 0         Sun 01:50           Sun 1
const model = {
  conversations: [
    { messages: [m('2024-01-01T09:00:00Z'), m('2024-01-01T09:30:00Z'), m('2024-03-30T23:30:00Z')] },
    { messages: [m('2024-01-01T09:45:00Z'), m('2024-03-31T01:30:00Z')] },
    { messages: [] },
    { messages: [m('2024-03-31T00:30:00Z'), m('2024-03-31T00:50:00Z')] },
  ],
}

const counts = (zone: string, row: number, hour: number) => hourCounts(localise(model, zone).conversations, { row, hour })

describe('hourCounts', () => {
  it.each([
    ['UTC', 0, 9, { 0: 2, 1: 1 }],
    ['UTC', 5, 23, { 0: 1 }],
    ['UTC', 6, 0, { 3: 2 }],
    ['UTC', 6, 1, { 1: 1 }],
    ['Europe/Berlin', 0, 9, {}],
    ['Europe/Berlin', 0, 10, { 0: 2, 1: 1 }],
    ['Europe/Berlin', 6, 0, { 0: 1 }],
    ['Europe/Berlin', 6, 1, { 3: 2 }],
    ['Europe/Berlin', 6, 2, {}],
    ['Europe/Berlin', 6, 3, { 1: 1 }],
  ])('in %s, row %i hour %i gives %j by conversation key', (zone, row, hour, expected) => {
    expect(counts(zone, row, hour)).toEqual(expected)
  })

  it('is told apart from the same hour on another weekday', () => {
    expect(counts('UTC', 1, 9)).toEqual({})
  })
})

describe('the chosen cell in the analysis', () => {
  const chat_report = { conversations: model.conversations.map(({ messages }) => ({ messages: messages.map(({ at }) => ({ time: new Date(at).toISOString(), type: 'Text', body: { text: 'a' } })) })) }

  it('has no counts without a cell', () => {
    expect(analyze({ chat_report }, { timeZone: 'UTC' }).hourCounts).toBeNull()
    expect(analyze({ chat_report }, { timeZone: 'UTC' }).hourCell).toBeNull()
  })

  it('says which cell the counts are for', () => {
    const cell = { row: 0, hour: 9, count: 99 }
    expect(analyze({ chat_report }, { timeZone: 'UTC', cell }).hourCell).toEqual({ row: 0, hour: 9 })
  })

  it('counts the same cell again in a new zone', () => {
    const cell = { row: 0, hour: 9 }
    expect(analyze({ chat_report }, { timeZone: 'UTC', cell }).hourCounts).toEqual({ 0: 2, 1: 1 })
    expect(analyze({ chat_report }, { timeZone: 'Europe/Berlin', cell }).hourCounts).toEqual({})
  })
})

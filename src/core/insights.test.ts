import { describe, expect, it } from 'vitest'
import type { ConversationRow } from './conversations'
import { weekCellLabel } from './copy'
import { busiestCells, busiestPeriods, detailInsight, durationText, listInsight, scopedListInsight, timelineInsight, weekInsight } from './insights'
import { weekCounts } from './heatmap'
import type { LocalMessage } from './local'
import { localTime } from './time'
import { timeline, type TimelinePeriod } from './timeline'
import { INSIGHT_METHOD } from './methods'

// JS weekday: 0 is Sunday. The date and time are not read by the week count.
const at = (weekday: number, hour: number): LocalMessage => ({ at: 0, date: '2024-01-01', hour, minute: 0, weekday })

const many = (n: number, weekday: number, hour: number) => Array.from({ length: n }, () => at(weekday, hour))

describe('weekInsight', () => {
  it('needs at least 20 messages in all', () => {
    const rest = Array.from({ length: 16 }, (_, hour) => at(1, hour))
    expect(weekInsight(weekCounts([[...many(3, 2, 23), ...rest]]))).toBeNull()
    expect(weekInsight(weekCounts([[...many(4, 2, 23), ...rest]]))).not.toBeNull()
  })

  it('needs a busiest hour of at least 3', () => {
    const twos = Array.from({ length: 12 }, (_, hour) => [at(1, hour), at(1, hour)]).flat()
    expect(twos.length).toBe(24)
    expect(weekInsight(weekCounts([twos]))).toBeNull()
  })

  it('names the weekday and the hour, and counts distinct conversations in the peak cell', () => {
    const rest = Array.from({ length: 12 }, (_, hour) => at(1, hour))
    const week = weekCounts([many(4, 2, 23), many(3, 2, 23), many(2, 2, 23), rest])
    expect(week.spread[1][23]).toBe(3)
    expect(weekInsight(week)).toEqual({
      id: 'heatmap-busiest-hour',
      headline: 'You sent the most messages on Tuesdays between 23:00 and midnight.',
      supportingText: '9 messages across 3 conversations.',
      methodId: 'busiest-hour',
    })
  })

  it('writes singular counts', () => {
    const rest = Array.from({ length: 17 }, (_, hour) => at(1, hour % 17))
    const week = weekCounts([[...many(3, 0, 5), ...rest]])
    const insight = weekInsight(week)!
    expect(insight.headline).toBe('You sent the most messages on Sundays between 05:00 and 06:00.')
    expect(insight.supportingText).toBe('3 messages across 1 conversation.')
  })

  it('uses the calendar weekday, so 01:00 on a Sunday is Sunday', () => {
    const week = weekCounts([[...many(5, 0, 1), ...Array.from({ length: 15 }, (_, hour) => at(3, hour))]])
    expect(weekInsight(week)!.headline).toBe('You sent the most messages on Sundays between 01:00 and 02:00.')
    expect(busiestCells(week)).toEqual([{ row: 6, hour: 1 }])
  })

  it('names both cells on a two-way tie, in week order, and highlights both', () => {
    const rest = Array.from({ length: 10 }, (_, hour) => at(3, hour))
    const week = weekCounts([[...many(5, 5, 22), ...many(5, 2, 23), ...rest]])
    expect(weekInsight(week)).toEqual({
      id: 'heatmap-busiest-hour',
      headline: 'Your busiest hours were Tuesdays between 23:00 and midnight and Fridays between 22:00 and 23:00, each with 5 messages.',
      methodId: 'busiest-hour',
    })
    expect(busiestCells(week)).toEqual([
      { row: 1, hour: 23 },
      { row: 4, hour: 22 },
    ])
  })

  it('does not name three or more tied hours', () => {
    const rest = Array.from({ length: 10 }, (_, hour) => at(3, hour))
    const week = weekCounts([[...many(4, 5, 22), ...many(4, 2, 23), ...many(4, 6, 9), ...rest]])
    expect(weekInsight(week)).toEqual({ id: 'heatmap-busiest-hour', headline: 'Your busiest hours each had 4 messages.', methodId: 'busiest-hour' })
    expect(busiestCells(week)).toHaveLength(3)
  })

  it('highlights nothing when there is no insight', () => {
    expect(busiestCells(weekCounts([many(5, 2, 9)]))).toEqual([])
  })

  it('puts a message in the viewing zone hour, across a daylight saving change', () => {
    // 2024-03-31 01:30 UTC is 03:30 in Berlin, because the clocks went from 02:00 to 03:00 an hour earlier.
    const instant = Date.UTC(2024, 2, 31, 1, 30)
    const local = (n: number) => Array.from({ length: n }, () => ({ at: instant, ...localTime(instant, 'Europe/Berlin') }))
    const rest = Array.from({ length: 16 }, (_, hour) => at(3, hour))
    const week = weekCounts([[...local(4), ...rest]])
    expect(weekInsight(week)!.headline).toBe('You sent the most messages on Sundays between 03:00 and 04:00.')
  })
})

const period = (start: string, count: number, state: TimelinePeriod['state'] = 'full'): TimelinePeriod => ({ start, count, state })
const iso = (start: string) => start
const name = (start: string) => `M${start.slice(5, 7)}`

describe('timelineInsight', () => {
  it('needs at least two complete periods', () => {
    expect(timelineInsight([period('2024-01-01', 9, 'partial'), period('2024-02-01', 5), period('2024-03-01', 9, 'partial')], 'month', name)).toBeNull()
    expect(timelineInsight([period('2024-01-01', 9, 'partial'), period('2024-02-01', 5), period('2024-03-01', 4), period('2024-04-01', 9, 'partial')], 'month', name)).not.toBeNull()
  })

  it('needs a positive maximum', () => {
    expect(timelineInsight([period('2024-01-01', 0), period('2024-02-01', 0)], 'month', name)).toBeNull()
  })

  it('never lets a partial or outside period win', () => {
    const periods = [period('2024-01-01', 3, 'partial'), period('2024-02-01', 4), period('2024-03-01', 6), period('2024-04-01', 50, 'partial'), period('2024-05-01', 0, 'outside')]
    expect(timelineInsight(periods, 'month', name)).toEqual({
      id: 'timeline-busiest-period',
      headline: 'M03 was your busiest complete month, with 6 messages.',
      methodId: 'busiest-period',
    })
    expect(busiestPeriods(periods)).toEqual(['2024-03-01'])
  })

  it('writes one message in the singular', () => {
    expect(timelineInsight([period('2024-02-01', 1), period('2024-03-01', 0)], 'week', name)!.headline).toBe('M02 was your busiest complete week, with 1 message.')
  })

  it('names two tied periods and highlights both', () => {
    const periods = [period('2024-02-01', 7), period('2024-03-01', 7), period('2024-04-01', 2)]
    expect(timelineInsight(periods, 'day', name)!.headline).toBe('M02 and M03 were your busiest complete days, each with 7 messages.')
    expect(busiestPeriods(periods)).toEqual(['2024-02-01', '2024-03-01'])
  })

  it('does not name three or more tied periods', () => {
    const periods = [period('2024-02-01', 7), period('2024-03-01', 7), period('2024-04-01', 7), period('2024-05-01', 2)]
    expect(timelineInsight(periods, 'month', name)!.headline).toBe('3 complete months shared your highest count of 7 messages.')
  })

  it('says complete for three tied periods even when a partial period is taller', () => {
    const periods = [period('2024-01-01', 50, 'partial'), period('2024-02-01', 7), period('2024-03-01', 7), period('2024-04-01', 7)]
    expect(timelineInsight(periods, 'month', name)!.headline).toBe('3 complete months shared your highest count of 7 messages.')
    expect(busiestPeriods(periods)).toHaveLength(3)
  })

  it('highlights nothing when there is no insight', () => {
    expect(busiestPeriods([period('2024-02-01', 7)])).toEqual([])
  })

  it('counts a message in the viewing zone month, across a daylight saving change', () => {
    // 2024-03-31 22:30 UTC is already 1 April in Berlin, so it belongs to April there and to March in UTC.
    const instant = Date.UTC(2024, 2, 31, 22, 30)
    const inMonth = (m: number, day: number, n: number, zone: string) =>
      Array.from({ length: n }, () => {
        const t = Date.UTC(2024, m, day, 12)
        return { at: t, ...localTime(t, zone) }
      })
    const build = (zone: string) => [
      [
        ...inMonth(1, 15, 1, zone),
        ...inMonth(2, 10, 2, zone),
        { at: instant, ...localTime(instant, zone) },
        ...inMonth(3, 10, 2, zone),
        ...inMonth(4, 2, 5, zone),
      ],
    ]
    const berlin = timeline(build('Europe/Berlin'), [], 'Europe/Berlin').month
    expect(timelineInsight(berlin, 'month', iso)!.headline).toBe('2024-04-01 was your busiest complete month, with 3 messages.')
    const utc = timeline(build('UTC'), [], 'UTC').month
    expect(timelineInsight(utc, 'month', iso)!.headline).toBe('2024-03-01 was your busiest complete month, with 3 messages.')
  })
})

const row = (key: number, size: number, inHour?: number): ConversationRow => ({ key, startAt: key, startDate: '2024-01-01', startTime: '00:00', size, spanMs: 0, inHour })
const rows = (sizes: number[]) => sizes.map((size, key) => row(key, size))

describe('listInsight large numbers', () => {
  it('groups the thousands in the median headlines', () => {
    const half = [...new Array(4).fill(1), ...new Array(2).fill(1200), ...new Array(4).fill(5000)]
    expect(listInsight(rows(half))!.headline).toBe('In half your conversations, you sent 1,200 messages or fewer.')
    const ties = [...new Array(3).fill(1), ...new Array(4).fill(1200), ...new Array(3).fill(5000)]
    expect(listInsight(rows(ties))!.headline).toBe('In 70% of your conversations, you sent 1,200 messages or fewer.')
    expect(listInsight(rows(new Array(10).fill(1200)))!.headline).toBe('In every conversation, you sent 1,200 messages or fewer.')
  })
})

describe('weekCellLabel', () => {
  it('says when the cell is a busiest hour', () => {
    expect(weekCellLabel('Tuesday', 23, 5, true)).toBe('Tuesday 23:00, 5 messages, busiest hour')
    expect(weekCellLabel('Tuesday', 23, 5)).toBe('Tuesday 23:00, 5 messages')
  })
})

describe('listInsight', () => {
  it('needs at least 10 conversations', () => {
    expect(listInsight(rows([1, 1, 1, 1, 1, 1, 1, 1, 1]))).toBeNull()
    expect(listInsight(rows([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]))).not.toBeNull()
  })

  it('reports the share with one message when it is at least half', () => {
    expect(listInsight(rows([1, 1, 1, 1, 1, 2, 3, 4, 5, 6]))).toEqual({
      id: 'list-single-share',
      headline: 'You sent one message in 50% of your conversations.',
      methodId: 'list-summary',
    })
  })

  it('ranks on integer counts and then rounds the percentage', () => {
    expect(listInsight(rows([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 5, 6, 7]))!.headline).toBe('You sent one message in 71% of your conversations.')
    expect(listInsight(rows([1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5]))!.headline).toBe('You sent one message in 67% of your conversations.')
  })

  it('never claims every conversation unless it is exact', () => {
    expect(listInsight(rows(new Array(10).fill(1)))!.headline).toBe('You sent one message in every one of your conversations.')
    expect(listInsight(rows([2, ...new Array(299).fill(1)]))!.headline).toBe('You sent one message in 99% of your conversations.')
  })

  it('reports the lower median when fewer than half have one message', () => {
    expect(listInsight(rows([1, 1, 1, 1, 2, 2, 3, 3, 5, 9]))).toEqual({
      id: 'list-median',
      headline: 'In half your conversations, you sent 2 messages or fewer.',
      methodId: 'list-summary',
    })
  })

  it('takes the lower of the two middle values for an even count', () => {
    expect(listInsight(rows([1, 1, 1, 1, 3, 4, 4, 4, 5, 9]))!.headline).toBe('In half your conversations, you sent 3 messages or fewer.')
  })

  it('takes the middle value for an odd count', () => {
    expect(listInsight(rows([1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8]))!.headline).toBe('In half your conversations, you sent 3 messages or fewer.')
  })

  it('reports the actual percentage when ties push it well above half', () => {
    // 7 of 10 are 3 messages or fewer, which is above the 60% limit; 6 of 10 is exactly at it.
    expect(listInsight(rows([1, 1, 1, 2, 3, 3, 3, 5, 6, 7]))!.headline).toBe('In 70% of your conversations, you sent 3 messages or fewer.')
    expect(listInsight(rows([1, 1, 1, 2, 3, 3, 5, 6, 7, 8]))!.headline).toBe('In half your conversations, you sent 3 messages or fewer.')
  })

  it('says every conversation when all are at or under the median', () => {
    expect(listInsight(rows([1, 1, 1, 1, 3, 3, 3, 3, 3, 3]))!.headline).toBe('In every conversation, you sent 3 messages or fewer.')
  })
})

describe('scopedListInsight', () => {
  it('sums the messages in the hour, never the full sizes', () => {
    const scoped = [row(0, 50, 10), row(1, 20, 12), row(2, 9, 7)]
    expect(scopedListInsight(scoped)).toEqual({
      id: 'list-in-hour',
      headline: 'You sent 29 messages across 3 conversations during this hour.',
      methodId: 'list-summary',
    })
  })

  it('writes singular counts and is null for nothing', () => {
    expect(scopedListInsight([row(0, 5, 1)])!.headline).toBe('You sent 1 message across 1 conversation during this hour.')
    expect(scopedListInsight([])).toBeNull()
  })
})

const MIN = 60_000
const HOUR = 60 * MIN

describe('detailInsight', () => {
  it('says one message plainly', () => {
    expect(detailInsight({ size: 1, spanMs: 0 })).toEqual({ id: 'detail-span', headline: 'You sent one message in this conversation.', methodId: 'detail-span' })
  })

  it('says identical recorded times', () => {
    expect(detailInsight({ size: 4, spanMs: 0 })!.headline).toBe('4 messages share the same recorded time.')
  })

  it('says under a minute up to the last millisecond', () => {
    expect(detailInsight({ size: 3, spanMs: 1 })!.headline).toBe('You sent 3 messages in under a minute.')
    expect(detailInsight({ size: 3, spanMs: MIN - 1 })!.headline).toBe('You sent 3 messages in under a minute.')
    expect(detailInsight({ size: 3, spanMs: MIN })!.headline).toBe('You sent 3 messages over 1 minute.')
  })

  it('gives the span without calling it time spent messaging', () => {
    expect(detailInsight({ size: 9, spanMs: HOUR + 42 * MIN })!.headline).toBe('You sent 9 messages over 1 hour and 42 minutes.')
  })
})

describe('durationText', () => {
  it('uses the two largest units and drops a zero', () => {
    expect(durationText(59 * MIN + 59_999)).toBe('59 minutes')
    expect(durationText(HOUR)).toBe('1 hour')
    expect(durationText(HOUR + MIN)).toBe('1 hour and 1 minute')
    expect(durationText(24 * HOUR)).toBe('1 day')
    expect(durationText(2 * 24 * HOUR + 3 * HOUR + 59 * MIN)).toBe('2 days and 3 hours')
  })
})

describe('insight methods', () => {
  it('states each threshold from the constant the code uses', () => {
    expect(INSIGHT_METHOD['busiest-hour'].join(' ')).toContain('at least 20 messages')
    expect(INSIGHT_METHOD['busiest-hour'].join(' ')).toContain('at least 3')
    expect(INSIGHT_METHOD['busiest-period'].join(' ')).toContain('at least 2 complete')
    expect(INSIGHT_METHOD['list-summary'].join(' ')).toContain('at least 10 conversations')
    expect(INSIGHT_METHOD['list-summary'].join(' ')).toContain('60%')
  })
})

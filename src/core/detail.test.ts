import { describe, expect, it } from 'vitest'
import { conversationDetail, spansDays, startsDay } from './detail'
import type { ChatModel, MessageType } from './normalise'

const at = (iso: string) => Date.parse(iso)
const m = (iso: string, type: MessageType | null) => ({ at: at(iso), type })

// Worked out by hand. Messages are deliberately out of order.
// Key 0, sorted: 03-30 23:30 Text, 03-31 00:00 Text, 03-31 01:30 Album, 03-31 09:45 Photo or video,
// 03-31 09:50 unknown type, 03-31 09:55 Other, 04-01 09:00 Location (all 2024, UTC).
// Size 7. Span 23:30 on 03-30 to 09:00 on 04-01 = 33 h 30 min = 120600000 ms.
// Gaps: 30 min, 90 min, 8 h 15 min, 5 min, 5 min, 23 h 5 min. Longest = 23 h 5 min = 83100000 ms.
// Categories: Text 2, Albums 1, Photos and video 1, Location 1, Other 2 (unknown type counts as Other).
// Key 1: one message. Key 2: empty.
// In Europe/Berlin the clocks go forward at 01:00 UTC on 03-31 (UTC+1 to UTC+2), so the times become
// 00:30, 01:00, 03:30, 11:45, 11:50, 11:55 and 11:00 on 04-01 (UTC+2).
const model: ChatModel = {
  conversations: [
    {
      messages: [
        m('2024-03-31T09:45:00Z', 'Photo or video'),
        m('2024-04-01T09:00:00Z', 'Location'),
        m('2024-03-30T23:30:00Z', 'Text'),
        m('2024-03-31T09:50:00Z', null),
        m('2024-03-31T01:30:00Z', 'Album'),
        m('2024-03-31T09:55:00Z', 'Other'),
        m('2024-03-31T00:00:00Z', 'Text'),
      ],
    },
    { messages: [m('2024-01-10T12:00:00Z', 'Text')] },
    { messages: [] },
  ],
}

describe('conversationDetail', () => {
  it('works out size, span, longest quiet gap and categories', () => {
    const detail = conversationDetail(model, 0, 'UTC')!
    expect(detail.key).toBe(0)
    expect(detail.size).toBe(7)
    expect(detail.spanMs).toBe(120600000)
    expect(detail.longestGapMs).toBe(83100000)
    expect(detail.categories).toEqual([
      { category: 'Text', count: 2 },
      { category: 'Albums', count: 1 },
      { category: 'Photos and video', count: 1 },
      { category: 'Location', count: 1 },
      { category: 'Other', count: 2 },
    ])
  })

  it('lists the messages in time order with a category each and no content', () => {
    const { messages } = conversationDetail(model, 0, 'UTC')!
    expect(messages.map((x) => [x.date, x.time, x.category])).toEqual([
      ['2024-03-30', '23:30', 'Text'],
      ['2024-03-31', '00:00', 'Text'],
      ['2024-03-31', '01:30', 'Albums'],
      ['2024-03-31', '09:45', 'Photos and video'],
      ['2024-03-31', '09:50', 'Other'],
      ['2024-03-31', '09:55', 'Other'],
      ['2024-04-01', '09:00', 'Location'],
    ])
    expect(Object.keys(messages[0]).sort()).toEqual(['at', 'category', 'date', 'time'])
  })

  it('shows the times in the viewing time zone and leaves the facts alone', () => {
    const detail = conversationDetail(model, 0, 'Europe/Berlin')!
    expect(detail.messages.map((x) => [x.date, x.time])).toEqual([
      ['2024-03-31', '00:30'],
      ['2024-03-31', '01:00'],
      ['2024-03-31', '03:30'],
      ['2024-03-31', '11:45'],
      ['2024-03-31', '11:50'],
      ['2024-03-31', '11:55'],
      ['2024-04-01', '11:00'],
    ])
    expect(detail.spanMs).toBe(120600000)
    expect(detail.longestGapMs).toBe(83100000)
  })

  it('says which two messages the longest quiet gap lies between', () => {
    const detail = conversationDetail(model, 0, 'UTC')!
    expect(detail.longestGapAt).toEqual([5, 6])
    expect([detail.messages[5].time, detail.messages[6].time]).toEqual(['09:55', '09:00'])
    const tie = conversationDetail({ conversations: [{ messages: [m('2024-01-01T10:00:00Z', 'Text'), m('2024-01-01T11:00:00Z', 'Text'), m('2024-01-01T12:00:00Z', 'Text')] }] }, 0, 'UTC')!
    expect([tie.longestGapMs, tie.longestGapAt]).toEqual([3600000, [0, 1]])
  })

  it('has no quiet gap for a single message', () => {
    const detail = conversationDetail(model, 1, 'UTC')!
    expect(detail.longestGapAt).toBeNull()
    expect([detail.size, detail.spanMs, detail.longestGapMs]).toEqual([1, 0, null])
    expect(detail.categories).toEqual([{ category: 'Text', count: 1 }])
  })

  it('gives nothing for an empty or unknown conversation', () => {
    expect(conversationDetail(model, 2, 'UTC')).toBeNull()
    expect(conversationDetail(model, 9, 'UTC')).toBeNull()
  })
})

// Worked out by hand. Coverage starts at 2024-05-01 22:30 UTC, the first message of conversation 0.
// That is day 05-01 in UTC, 05-02 07:30 in Asia/Tokyo (UTC+9) and 05-01 18:30 in America/New_York (UTC-4 in May).
// Conversation 0 first 05-01 22:30Z: flagged in every zone (it holds the coverage start itself).
// Conversation 1 first 05-01 23:45Z: UTC 05-01 flagged; Tokyo 05-02 08:45 flagged; New York 05-01 19:45 flagged.
// Conversation 2 first 05-02 05:00Z: UTC 05-02 not flagged; Tokyo 05-02 14:00 flagged; New York 05-02 01:00 not flagged.
// Conversation 3 single message 05-04 12:00Z: not flagged anywhere.
// Conversation 4 two records at exactly 05-01 22:30Z (Text, Album): first message 22:30, size 2, span 0, flagged in UTC.
const coverageModel: ChatModel = {
  conversations: [
    { messages: [m('2024-05-03T10:00:00Z', 'Text'), m('2024-05-01T22:30:00Z', 'Text')] },
    { messages: [m('2024-05-01T23:45:00Z', 'Text'), m('2024-05-02T08:00:00Z', 'Text')] },
    { messages: [m('2024-05-02T05:00:00Z', 'Text'), m('2024-05-02T06:00:00Z', 'Text')] },
    { messages: [m('2024-05-04T12:00:00Z', 'Text')] },
    { messages: [m('2024-05-01T22:30:00Z', 'Text'), m('2024-05-01T22:30:00Z', 'Album')] },
  ],
}

describe('first message and the coverage start flag', () => {
  const flags = (zone: string) => [0, 1, 2, 3, 4].map((key) => conversationDetail(coverageModel, key, zone)!.mayHaveStartedEarlier)

  it('flags conversations whose first message is on the first day of coverage, in UTC', () => {
    expect(flags('UTC')).toEqual([true, true, false, false, true])
  })

  it('uses the local calendar day of the coverage start in the viewing zone', () => {
    expect(flags('Asia/Tokyo')).toEqual([true, true, true, false, true])
    expect(flags('America/New_York')).toEqual([true, true, false, false, true])
  })

  it('takes the first message from the earliest time, not the order given', () => {
    const detail = conversationDetail(coverageModel, 0, 'Asia/Tokyo')!
    expect([detail.messages[0].date, detail.messages[0].time]).toEqual(['2024-05-02', '07:30'])
  })

  it('handles a single message, and a pair at the same millisecond', () => {
    const single = conversationDetail(coverageModel, 3, 'UTC')!
    expect([single.messages[0].date, single.messages[0].time, single.size]).toEqual(['2024-05-04', '12:00', 1])
    const pair = conversationDetail(coverageModel, 4, 'UTC')!
    expect([pair.messages[0].time, pair.size, pair.spanMs]).toEqual(['22:30', 2, 0])
  })
})

describe('grouping messages by local day', () => {
  const starts = (zone: string, key = 0) => {
    const { messages } = conversationDetail(model, key, zone)!
    return messages.map((_, i) => startsDay(messages, i))
  }

  it('starts a day at the first message and wherever the local date changes, in UTC', () => {
    // 03-30 23:30 | 03-31 00:00, 01:30, 09:45, 09:50, 09:55 | 04-01 09:00
    expect(starts('UTC')).toEqual([true, true, false, false, false, false, true])
  })

  it('moves the 23:30 message into the next day in Berlin, where the clocks went forward that night', () => {
    // 00:30, 01:00, 03:30, 11:45, 11:50, 11:55 on 03-31 (the 02:00 hour never happens) | 11:00 on 04-01
    expect(starts('Europe/Berlin')).toEqual([true, false, false, false, false, false, true])
  })

  it('splits the same messages differently where the clocks are behind UTC', () => {
    // New York is UTC-4 from 03-10: 19:30, 20:00 and 21:30 on 03-30 | 05:45, 05:50 and 05:55 on 03-31 | 05:00 on 04-01
    expect(starts('America/New_York')).toEqual([true, false, false, true, false, false, true])
  })

  it('says whether a conversation spans more than one day', () => {
    const days = (zone: string, key: number) => spansDays(conversationDetail(model, key, zone)!.messages)
    expect(days('UTC', 0)).toBe(true)
    expect(days('Europe/Berlin', 0)).toBe(true)
    expect(days('UTC', 1)).toBe(false)
  })

  it('works the answer out once, with the detail', () => {
    expect(conversationDetail(model, 0, 'UTC')!.spansDays).toBe(true)
    expect(conversationDetail(model, 1, 'UTC')!.spansDays).toBe(false)
  })

  it('sees a day change in the middle even when the first and last dates match', () => {
    // A clock that goes back at midnight (00:00 becomes 23:00 the day before) can repeat a date: 10th, 11th, 10th.
    const dates = (...days: string[]) => days.map((date) => ({ date }))
    expect(spansDays(dates('2024-02-10', '2024-02-11', '2024-02-10'))).toBe(true)
    expect(spansDays(dates('2024-02-10', '2024-02-10', '2024-02-10'))).toBe(false)
    expect(spansDays([])).toBe(false)
  })

  it('does not call a conversation within one local day multi-day, even across midnight UTC', () => {
    const late = { conversations: [{ messages: [m('2024-03-31T21:30:00Z', 'Text'), m('2024-03-31T23:30:00Z', 'Text')] }] }
    // Tokyo is UTC+9: 06:30 and 08:30 on 04-01
    expect(spansDays(conversationDetail(late, 0, 'Asia/Tokyo')!.messages)).toBe(false)
    expect(spansDays(conversationDetail(late, 0, 'UTC')!.messages)).toBe(false)
    const cross = { conversations: [{ messages: [m('2024-03-31T21:30:00Z', 'Text'), m('2024-04-01T00:30:00Z', 'Text')] }] }
    expect(spansDays(conversationDetail(cross, 0, 'UTC')!.messages)).toBe(true)
  })
})

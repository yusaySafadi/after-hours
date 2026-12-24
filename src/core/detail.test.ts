import { describe, expect, it } from 'vitest'
import { conversationDetail } from './detail'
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

  it('has no quiet gap for a single message', () => {
    const detail = conversationDetail(model, 1, 'UTC')!
    expect([detail.size, detail.spanMs, detail.longestGapMs]).toEqual([1, 0, null])
    expect(detail.categories).toEqual([{ category: 'Text', count: 1 }])
  })

  it('gives nothing for an empty or unknown conversation', () => {
    expect(conversationDetail(model, 2, 'UTC')).toBeNull()
    expect(conversationDetail(model, 9, 'UTC')).toBeNull()
  })
})

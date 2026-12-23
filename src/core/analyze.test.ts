import { describe, expect, it } from 'vitest'
import { analyze, ExportProblem } from './analyze'

const msg = (time: string, text: string, type = 'Text') => ({ time, type, body: { text } })

// Hand-computed: conversation A has 4 records but one is an exact duplicate (3 messages).
// Conversation B has 2 messages, one identical to A's first but in another conversation, so it counts.
// Total 5. Earliest 2024-01-05T10:00Z, latest 2024-03-31T00:01Z.
const fixture = {
  chat_report: {
    conversations: [
      {
        messages: [
          msg('2024-03-30T23:59:00.000Z', 'hey'),
          msg('2024-03-31T00:01:00.000Z', 'hi'),
          msg('2024-03-31T00:01:00.000Z', 'hi'),
          msg('2024-03-31T00:01:00.000Z', 'yo'),
        ],
      },
      { messages: [msg('2024-01-05T10:00:00.000Z', 'x'), msg('2024-03-30T23:59:00.000Z', 'hey')] },
    ],
  },
}

describe('analyze', () => {
  it('counts messages once per duplicate record and finds the date range', () => {
    expect(analyze(fixture)).toEqual({
      totalMessages: 5,
      firstAt: Date.UTC(2024, 0, 5, 10, 0),
      lastAt: Date.UTC(2024, 2, 31, 0, 1),
    })
  })

  it('counts messages without a type', () => {
    const result = analyze({ chat_report: { conversations: [{ messages: [{ time: '2024-01-01T00:00:00Z', body: {} }] }] } })
    expect(result.totalMessages).toBe(1)
  })

  it('returns an empty range for an export with no messages', () => {
    expect(analyze({ chat_report: { conversations: [] } })).toEqual({ totalMessages: 0, firstAt: null, lastAt: null })
  })

  it('skips records with an unreadable time and conversations without messages', () => {
    const result = analyze({
      chat_report: { conversations: [{ messages: [{ time: 'not a time' }, msg('2024-01-01T00:00:00Z', 'a')] }, {}, null] },
    })
    expect(result.totalMessages).toBe(1)
  })

  it('explains what is wrong when the chat report is missing or malformed', () => {
    expect(() => analyze({})).toThrow(ExportProblem)
    expect(() => analyze({ chat_report: { conversations: 'nope' } })).toThrow(/chat report/)
  })
})

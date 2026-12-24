import { describe, expect, it } from 'vitest'
import { localise } from './local'

const at = (iso: string) => Date.parse(iso)

// 2024-03-30T23:30Z is Saturday 23:30 in UTC and Sunday 2024-03-31 00:30 in Berlin (UTC+1 until 01:00Z that night).
const model = {
  conversations: [
    { messages: [{ at: at('2024-03-30T23:30:00Z'), type: 'Text' as const }, { at: at('2024-01-01T09:00:00Z'), type: null }] },
    { messages: [] },
    { messages: [{ at: at('2024-04-01T10:00:00Z'), type: 'Album' as const }] },
  ],
}

describe('localise', () => {
  it('converts each message once, keeping conversations in place', () => {
    const { conversations } = localise(model, 'Europe/Berlin')
    expect(conversations.map((c) => c.length)).toEqual([2, 0, 1])
    expect(conversations[0][0]).toEqual({ at: at('2024-03-30T23:30:00Z'), date: '2024-03-31', hour: 0, minute: 30, weekday: 0 })
    expect(conversations[2][0]).toMatchObject({ date: '2024-04-01', hour: 12, minute: 0, weekday: 1 })
  })

  it('totals messages, unknown types and the first and last instant', () => {
    expect(localise(model, 'UTC')).toMatchObject({
      totalMessages: 3,
      unknownTypeCount: 1,
      firstAt: at('2024-01-01T09:00:00Z'),
      lastAt: at('2024-04-01T10:00:00Z'),
    })
  })

  it('has no first or last instant with no messages', () => {
    expect(localise({ conversations: [] }, 'UTC')).toEqual({ conversations: [], totalMessages: 0, unknownTypeCount: 0, firstAt: null, lastAt: null })
  })
})

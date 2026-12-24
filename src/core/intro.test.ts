import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { demoExport } from './demo'
import { introFacts } from './intro'

const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })

// 2024-01-01 is a Monday. Night is 18:00 to 06:00, so 05:59 and 18:00 count and 06:00 and 17:59 do not.
const fixture = {
  chat_report: {
    conversations: [
      { messages: [msg('2024-01-01T05:59:00.000Z'), msg('2024-01-01T06:00:00.000Z'), msg('2024-01-01T17:59:00.000Z')] },
      { messages: [msg('2024-01-06T18:00:00.000Z'), msg('2024-01-06T19:00:00.000Z'), msg('2024-01-07T09:00:00.000Z'), msg('2024-01-07T10:00:00.000Z')] },
    ],
  },
}

describe('introFacts', () => {
  it('works out the night share, the busiest day, the first message and the longest conversation', () => {
    const facts = introFacts(analyze(fixture))!
    expect(facts.messages).toBe(7)
    expect(facts.conversations).toBe(2)
    expect(facts.nightPercent).toBe(43)
    expect(facts.busiestDay).toBe('Monday')
    expect(facts.first).toEqual({ date: '2024-01-01', time: '05:59' })
    expect(facts.longest).toEqual({ size: 4, spanMs: 16 * 3_600_000 })
    expect(facts.firstDate).toBe('2024-01-01')
    expect(facts.lastDate).toBe('2024-01-07')
  })

  it('has nothing to show for an export with no messages', () => {
    expect(introFacts(analyze({ chat_report: { conversations: [] } }))).toBeNull()
  })

  it('has facts for the demo export', () => {
    const facts = introFacts(analyze(demoExport()))!
    expect(facts.nightPercent).toBeGreaterThanOrEqual(0)
    expect(facts.nightPercent).toBeLessThanOrEqual(100)
  })
})

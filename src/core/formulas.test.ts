import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { conversationDetail } from './detail'
import { busiestHourFormula, firstMessageFormula, gapFormula, introFirstFormula, introLongestFormula, nightFormula, SECONDS_NOTE, sizeFormula, spanFormula, totalFormula } from './formulas'
import { weekCounts } from './heatmap'
import { introFacts } from './intro'
import { weekInsight } from './insights'
import type { LocalMessage } from './local'
import type { ChatModel } from './normalise'

const at = (weekday: number, hour: number): LocalMessage => ({ at: 0, date: '2024-01-01', hour, minute: 0, weekday })
const many = (n: number, weekday: number, hour: number) => Array.from({ length: n }, () => at(weekday, hour))

const model: ChatModel = {
  conversations: [
    {
      messages: [
        { at: Date.parse('2024-03-31T09:45:00Z'), type: 'Photo or video' },
        { at: Date.parse('2024-04-01T09:00:00Z'), type: 'Location' },
        { at: Date.parse('2024-03-30T23:30:00Z'), type: 'Text' },
        { at: Date.parse('2024-03-31T09:50:00Z'), type: null },
        { at: Date.parse('2024-03-31T01:30:00Z'), type: 'Album' },
        { at: Date.parse('2024-03-31T09:55:00Z'), type: 'Other' },
        { at: Date.parse('2024-03-31T00:00:00Z'), type: 'Text' },
      ],
    },
    { messages: [{ at: Date.parse('2024-01-10T12:00:00Z'), type: 'Text' }] },
  ],
}

describe('number formulas', () => {
  it('fills in the total from the conversation count', () => {
    expect(totalFormula(1530, 12)).toBe('1,530 messages = the messages in your 12 conversations added up. A duplicate record counts once.')
    expect(totalFormula(1, 1)).toBe('1 message = the messages in your 1 conversation added up. A duplicate record counts once.')
  })

  it('fills in the night share with the same counts the percent came from', () => {
    expect(nightFormula(412, 1530, 27)).toBe('412 of 1,530 messages sent at night (18:00 to 06:00) = 27%')
  })

  it('the night formula uses the counts behind the intro percent', () => {
    // 18:00 and 05:59 are night, 06:00 and 17:59 are not. Two of four is 50%. A third message at 02:00 makes two of three, which is 66.7%, shown as 67%.
    const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })
    const four = analyze({ chat_report: { conversations: [{ messages: [msg('2024-01-06T18:00:00Z'), msg('2024-01-06T05:59:00Z'), msg('2024-01-06T06:00:00Z'), msg('2024-01-06T17:59:00Z')] }] } }, { timeZone: 'UTC' })
    const facts = introFacts(four)!
    expect([facts.night, facts.weekTotal, facts.nightPercent]).toEqual([2, 4, 50])
    expect(nightFormula(facts.night, facts.weekTotal, facts.nightPercent)).toBe('2 of 4 messages sent at night (18:00 to 06:00) = 50%')
    const three = analyze({ chat_report: { conversations: [{ messages: [msg('2024-01-06T18:00:00Z'), msg('2024-01-06T02:00:00Z'), msg('2024-01-06T12:00:00Z')] }] } }, { timeZone: 'UTC' })
    const second = introFacts(three)!
    expect([second.night, second.weekTotal, second.nightPercent]).toEqual([2, 3, 67])
    expect(second.weekTotal).toBe(three.totalMessages)
  })

  it('names the busiest hour and its count, and says which hours tie', () => {
    const rest = Array.from({ length: 12 }, (_, hour) => at(1, hour))
    const single = weekCounts([many(4, 2, 23), many(3, 2, 23), many(2, 2, 23), rest])
    expect(weekInsight(single)!.supportingText).toBe('9 messages across 3 conversations.')
    expect(busiestHourFormula(single)).toBe('Tuesdays 23:00 to midnight hold 9 messages, added up over every Tuesday in your export. No other hour of the week has more.')

    // JS weekday 0 is Sunday and 3 is Wednesday, and the week runs Monday to Sunday, so Wednesday comes first.
    const tied = weekCounts([[...many(5, 0, 1), ...many(5, 3, 9), ...Array.from({ length: 12 }, (_, hour) => at(1, hour))]])
    expect(busiestHourFormula(tied)).toBe('Each of these hours holds 5 messages, added up over every such weekday in your export: Wednesdays 09:00 to 10:00, Sundays 01:00 to 02:00. No other hour has more.')
  })

  it('says nothing about a busiest hour when the sentence is not shown', () => {
    expect(busiestHourFormula(weekCounts([many(3, 2, 23)]))).toBeNull()
  })

  it('shows the sums behind a conversation, in the viewing time zone', () => {
    const utc = conversationDetail(model, 0, 'UTC')!
    expect(firstMessageFormula(utc)).toBe('The earliest of the 7 messages you sent in this conversation: 30 March 2024, 23:30.')
    expect(sizeFormula(utc)).toBe('You sent 7 messages in this conversation. A duplicate record counts once.')
    expect(spanFormula(utc)).toBe(`Last message minus first message: 1 April 2024, 09:00 (UTC+0) minus 30 March 2024, 23:30 (UTC+0) = 1 day 9 h. ${SECONDS_NOTE}`)
    expect(gapFormula(utc)).toBe(`The longest wait between two messages in a row: from 31 March 2024, 09:55 (UTC+0) to 1 April 2024, 09:00 (UTC+0) = 23 h 5 min. ${SECONDS_NOTE}`)

    const berlin = conversationDetail(model, 0, 'Europe/Berlin')!
    expect(firstMessageFormula(berlin)).toBe('The earliest of the 7 messages you sent in this conversation: 31 March 2024, 00:30.')
    expect(spanFormula(berlin)).toBe(`Last message minus first message: 1 April 2024, 11:00 (UTC+2) minus 31 March 2024, 00:30 (UTC+1) = 1 day 9 h. ${SECONDS_NOTE}`)
    expect(gapFormula(berlin)).toBe(`The longest wait between two messages in a row: from 31 March 2024, 11:55 (UTC+2) to 1 April 2024, 11:00 (UTC+2) = 23 h 5 min. ${SECONDS_NOTE}`)
  })

  it('shows the offsets when the clocks change between two messages, so equal times are not a zero gap', () => {
    // 00:30Z and 01:30Z on 27 October 2024 are one hour apart, and Berlin shows both as 02:30.
    const change: ChatModel = { conversations: [{ messages: [{ at: Date.parse('2024-10-27T00:30:00Z'), type: 'Text' }, { at: Date.parse('2024-10-27T01:30:00Z'), type: 'Text' }] }] }
    const detail = conversationDetail(change, 0, 'Europe/Berlin')!
    expect(detail.messages.map((message) => message.time)).toEqual(['02:30', '02:30'])
    expect(spanFormula(detail)).toBe(`Last message minus first message: 27 October 2024, 02:30 (UTC+1) minus 27 October 2024, 02:30 (UTC+2) = 1 h 0 min. ${SECONDS_NOTE}`)
    expect(gapFormula(detail)).toBe(`The longest wait between two messages in a row: from 27 October 2024, 02:30 (UTC+2) to 27 October 2024, 02:30 (UTC+1) = 1 h 0 min. ${SECONDS_NOTE}`)
  })

  it('says that the shown times leave out seconds, because the sum uses the exact ones', () => {
    // 12:00:59 and 12:02:00 show as 12:00 and 12:02, but they are 61 seconds apart, which is 1 min.
    const close: ChatModel = { conversations: [{ messages: [{ at: Date.parse('2024-05-01T12:00:59Z'), type: 'Text' }, { at: Date.parse('2024-05-01T12:02:00Z'), type: 'Text' }] }] }
    const detail = conversationDetail(close, 0, 'UTC')!
    expect(spanFormula(detail)).toBe(`Last message minus first message: 1 May 2024, 12:02 (UTC+0) minus 1 May 2024, 12:00 (UTC+0) = 1 min. ${SECONDS_NOTE}`)
    expect(SECONDS_NOTE).toBe('The times are shown to the minute, and the sum uses the exact times, rounded down.')
  })

  it('writes a span under a minute in lower case inside the sum', () => {
    const quick: ChatModel = { conversations: [{ messages: [{ at: Date.parse('2024-05-01T12:00:00Z'), type: 'Text' }, { at: Date.parse('2024-05-01T12:00:30Z'), type: 'Text' }] }] }
    const detail = conversationDetail(quick, 0, 'UTC')!
    expect(spanFormula(detail)).toBe(`Last message minus first message: 1 May 2024, 12:00 (UTC+0) minus 1 May 2024, 12:00 (UTC+0) = under a minute. ${SECONDS_NOTE}`)
    expect(gapFormula(detail)).toBe(`The longest wait between two messages in a row: from 1 May 2024, 12:00 (UTC+0) to 1 May 2024, 12:00 (UTC+0) = under a minute. ${SECONDS_NOTE}`)
  })

  it('writes half-hour and negative offsets the way people do', () => {
    const one: ChatModel = { conversations: [{ messages: [{ at: Date.parse('2024-05-01T12:00:00Z'), type: 'Text' }, { at: Date.parse('2024-05-01T13:00:00Z'), type: 'Text' }] }] }
    expect(spanFormula(conversationDetail(one, 0, 'Asia/Kolkata')!)).toContain('(UTC+5:30) minus')
    expect(spanFormula(conversationDetail(one, 0, 'America/New_York')!)).toContain('(UTC-4) minus')
    expect(spanFormula(conversationDetail(one, 0, 'America/St_Johns')!)).toContain('(UTC-2:30) minus')
  })

  it('explains a conversation with one message', () => {
    const one = conversationDetail(model, 1, 'UTC')!
    expect(sizeFormula(one)).toBe('You sent 1 message in this conversation. A duplicate record counts once.')
    expect(spanFormula(one)).toBe('With one message, the first and last message are the same, so the span is under a minute.')
    expect(gapFormula(one)).toBe('With one message there is no gap to measure.')
  })

  it('fills in the intro slides for the first message and the biggest conversation', () => {
    expect(introFirstFormula(12, '3 March 2024', '21:04')).toBe('The earliest first message of your 12 conversations: 3 March 2024, 21:04.')
    expect(introLongestFormula(340, 12)).toBe('The most messages in any of your 12 conversations: 340. If two tie, the one with the longer span wins.')
  })
})

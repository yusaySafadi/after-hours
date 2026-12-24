import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { DUPLICATE_RULE, FIRST_MESSAGE_CAVEAT, NIGHT_SPAN, skylineWindowText, timelineNote } from './copy'
import { CATEGORIES } from './detail'
import { BLOCK_HOURS, BLOCKS, PHONE_MAX_WIDTH, RAMP_STEPS, legendSteps } from './heatmap'
import { introFacts } from './intro'
import { MIN_COMPLETE_PERIODS } from './insights'
import { FACTS_METHOD, hourMethod, INSIGHT_METHOD, INTRO_METHOD, LIST_METHOD, NIGHT_RULE, skylineMethod, timelineMethod, TOTAL_METHOD, VIEWING_ZONE_RULE, weekMethod } from './methods'
import { isNightHour, nightOf, NIGHT_ENDS, NIGHT_STARTS } from './time'

const msg = (time: string) => ({ time, type: 'Text', body: { text: 'a' } })

describe('methods text', () => {
  it('never repeats a line when the hour explanation is added to the list explanation', () => {
    const lines = [...LIST_METHOD, ...hourMethod('Monday 09:00')]
    expect(new Set(lines).size).toBe(lines.length)
  })

  it('names the message type in the duplicate rule and the skipped records in the total', () => {
    expect(TOTAL_METHOD.join(' ')).toContain('same message type')
    expect(TOTAL_METHOD.join(' ')).toContain('without a readable time')
  })

  it('states the night rule from the same constants the night code uses', () => {
    expect(NIGHT_SPAN).toBe(`${String(NIGHT_STARTS).padStart(2, '0')}:00 to ${String(NIGHT_ENDS).padStart(2, '0')}:00`)
    expect(NIGHT_RULE).toContain(NIGHT_SPAN)
    expect(NIGHT_RULE).toContain('18:00 to 06:00')
    for (let hour = 0; hour < 24; hour++) {
      const time = { date: '2024-01-06', hour, minute: 0, weekday: 6 }
      expect(isNightHour(hour)).toBe(nightOf(time) !== null)
    }
    expect(isNightHour(17)).toBe(false)
    expect(isNightHour(18)).toBe(true)
    expect(isNightHour(5)).toBe(true)
    expect(isNightHour(6)).toBe(false)
  })

  it('matches the night share in the intro to the stated rule', () => {
    const result = analyze({
      chat_report: { conversations: [{ messages: [msg('2024-01-06T18:00:00Z'), msg('2024-01-06T05:59:00Z'), msg('2024-01-06T06:00:00Z'), msg('2024-01-06T17:59:00Z')] }] },
    }, { timeZone: 'UTC' })
    expect(introFacts(result)?.nightPercent).toBe(50)
    expect(INTRO_METHOD.week[0]).toContain(NIGHT_RULE)
  })

  it('says duplicates count once, and the total really does count them once', () => {
    expect(TOTAL_METHOD.join(' ')).toContain(DUPLICATE_RULE)
    const same = msg('2024-01-06T18:00:00Z')
    const result = analyze({ chat_report: { conversations: [{ messages: [same, { ...same }] }] } }, { timeZone: 'UTC' })
    expect(result.totalMessages).toBe(1)
  })

  it('counts a message with no type as Other, as the text says', () => {
    expect(TOTAL_METHOD.join(' ')).toContain('Other')
    const result = analyze({ chat_report: { conversations: [{ messages: [{ time: '2024-01-06T18:00:00Z', body: {} }] }] } }, { timeZone: 'UTC' })
    expect(result.totalMessages).toBe(1)
    expect(result.unknownTypeCount).toBe(1)
  })

  it('names every message category the detail can show', () => {
    for (const category of CATEGORIES) expect(FACTS_METHOD.join(' ')).toContain(category)
  })

  it('describes the heatmap colour steps as the legend has them', () => {
    const text = weekMethod(40).join(' ')
    expect(text).toContain(`${RAMP_STEPS} steps`)
    expect(text).toContain('40 messages')
    expect(legendSteps(40)).toHaveLength(RAMP_STEPS)
  })

  it('reuses the existing notes instead of a second copy', () => {
    expect(LIST_METHOD.join(' ')).toContain(FIRST_MESSAGE_CAVEAT)
    expect(FACTS_METHOD.join(' ')).toContain(FIRST_MESSAGE_CAVEAT)
    expect(INTRO_METHOD.first).toContain(FIRST_MESSAGE_CAVEAT)
  })

  it('states week and month rules that the timeline note also states', () => {
    expect(timelineMethod('week').join(' ')).toContain('Weeks start on a Monday')
    expect(timelineNote('week')).toContain('starts on a Monday')
    expect(timelineMethod('day').join(' ')).not.toContain('Monday')
  })

  it('states the list sentence rule for the full list and for a chosen hour', () => {
    const text = INSIGHT_METHOD['list-summary'].join(' ')
    expect(text).toContain('Without an hour chosen, the sentence appears only with at least 10 conversations.')
    expect(text).toContain('With an hour chosen, it appears whenever that hour has at least one conversation')
    expect(text).toContain('adds up your messages from that hour only')
  })

})

describe('the skyline note', () => {
  it('states the night rule, the window scale and the moon rule from the constants the code uses', () => {
    const lines = skylineMethod(3)
    const text = lines.join(' ')
    expect(text).toContain(NIGHT_RULE)
    expect(text).toContain(`${MIN_COMPLETE_PERIODS} complete weeks`)
    expect(text).toContain('one window stands for 3 night messages or fewer')
    expect(skylineMethod(1).join(' ')).toContain('one window for each night message')
    expect(text).toContain(VIEWING_ZONE_RULE)
    expect(new Set(lines).size).toBe(lines.length)
  })

  it('says the window scale and the readout agree', () => {
    expect(skylineWindowText(3)).toBe('one for every 3 night messages or fewer')
    expect(skylineWindowText(1)).toBe('one for each night message')
  })
})

describe('the phone week note', () => {
  it('states the block size and the phone width from the same constants', () => {
    const text = weekMethod(40, 25).join(' ')
    expect(text).toContain(`${BLOCKS} blocks of ${BLOCK_HOURS} hours`)
    expect(text).toContain(`${PHONE_MAX_WIDTH} pixels`)
    expect(text).toContain('25 messages')
    expect(weekMethod(40).join(' ')).not.toContain('blocks of')
  })
})

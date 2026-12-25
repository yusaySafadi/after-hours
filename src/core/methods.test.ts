import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { DUPLICATE_RULE, FIRST_MESSAGE_CAVEAT, NIGHT_SPAN, skylineWindowText, timelineNote } from './copy'
import { CATEGORIES } from './detail'
import { BLOCK_HOURS, BLOCKS, PHONE_MAX_WIDTH, RAMP_STEPS, legendSteps } from './heatmap'
import { introFacts } from './intro'
import { MIN_COMPLETE_PERIODS } from './insights'
import { glossaryTerms, TERMS_DEFINED_ABOVE, TERMS_NOT_IN_USE, TERMS_SHOWN, wordsUsed } from './glossary'
import { COVERAGE_METHOD, FACTS_METHOD, FORMULA_HELP, hourMethod, INSIGHT_METHOD, INTRO_METHOD, LIST_METHOD, METHODS_HASH, methodsSections, NIGHT_RULE, skylineMethod, timelineMethod, TOTAL_METHOD, VIEWING_ZONE_RULE, WEEK_BLOCKS_RULE, weekMethod } from './methods'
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

describe('the Methods page', () => {
  const sections = methodsSections()
  const page = sections.map((section) => section.lines.join(' ')).join(' ')

  it('explains the night rule on its own, with the same sentence the notes use', () => {
    const night = sections.find((section) => section.id === 'night')!
    expect(night.lines).toContain(NIGHT_RULE)
    expect(night.lines.join(' ')).toContain('01:00 on a Sunday is part of Saturday night')
    expect(night.lines.join(' ')).toContain('divided by all your messages')
  })

  it('reuses the lines of every note instead of writing them again', () => {
    for (const line of [...TOTAL_METHOD, ...LIST_METHOD, ...FACTS_METHOD, ...COVERAGE_METHOD, ...timelineMethod('week'), ...Object.values(INSIGHT_METHOD).flat()]) expect(page).toContain(line)
    for (const line of [...weekMethod(), WEEK_BLOCKS_RULE, ...skylineMethod()]) expect(page).toContain(line)
  })

  it('has no line that is only true for one export', () => {
    expect(weekMethod().join(' ')).not.toMatch(/\d+ messages?\./)
    expect(skylineMethod().join(' ')).not.toContain('one window stands for')
    expect(skylineMethod().join(' ')).toContain('smallest at which every building fits its windows')
  })

  it('gives every section a unique id, a title and at least one line', () => {
    expect(new Set(sections.map((section) => section.id)).size).toBe(sections.length)
    for (const section of sections) {
      expect(section.title).not.toBe('')
      expect(section.lines.length).toBeGreaterThan(0)
    }
  })

  it('never repeats a line within a section', () => {
    for (const section of sections) expect(new Set(section.lines).size).toBe(section.lines.length)
  })

  it('links the notes to the page and says what the question mark does', () => {
    expect(METHODS_HASH).toBe('#methods')
    expect(page).toContain(FORMULA_HELP)
  })
})

describe('the glossary on the Methods page', () => {
  it('reads every term of GLOSSARY.md, with its definition', () => {
    const terms = glossaryTerms()
    expect(terms.map((entry) => entry.term).slice(0, 3)).toEqual(['Export', 'Report', 'Coverage'])
    expect(terms.find((entry) => entry.term === 'Window')?.definition).toBe('One lit square on a building in the skyline. All buildings share one scale, so a window stands for the same number of night messages everywhere.')
    expect(terms.every((entry) => entry.definition !== '' && !entry.definition.includes('_Avoid_'))).toBe(true)
  })

  it('has to decide, for every glossary term, whether the page shows it, defines it above or leaves it out', () => {
    const all = glossaryTerms().map((entry) => entry.term)
    const decided = [...TERMS_SHOWN, ...TERMS_DEFINED_ABOVE, ...TERMS_NOT_IN_USE]
    expect(new Set(decided).size).toBe(decided.length)
    expect([...decided].sort()).toEqual([...all].sort())
  })

  it('shows the terms that are in use, and the ones defined above are defined above', () => {
    const shown = wordsUsed().map((entry) => entry.term)
    expect(shown).toEqual(TERMS_SHOWN)
    for (const term of ['Night', 'Duplicate record', 'First message', 'Conversation size', 'Conversation span']) expect(TERMS_DEFINED_ABOVE).toContain(term)
    const page = methodsSections().map((section) => section.lines.join(' ')).join(' ')
    expect(page).toContain('Night is')
    expect(page).toContain('Conversation size')
    expect(page).toContain('Conversation span')
    expect(page).toContain('First message')
    expect(page).toContain('A duplicate record counts once.')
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

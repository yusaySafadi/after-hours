import { describe, expect, it } from 'vitest'
import { categoriesText, CHECK_TITLE, ERROR_TITLE, GUIDE_TITLE, INTRO_TITLE, listSummaryText, RESULT_DEMO_TITLE, RESULT_TITLE, screenTitle, skylineDetail, skylineHeadline, skylineStateText, skylineValueText, weekCellRange } from './copy'

describe('screenTitle', () => {
  it('puts the screen first and the site name last, and leaves the landing page with the name alone', () => {
    expect(screenTitle(null)).toBe('After Hours')
    expect(screenTitle('Check it yourself')).toBe('Check it yourself | After Hours')
  })

  it('gives every screen a different title', () => {
    const titles = [null, INTRO_TITLE, RESULT_TITLE, RESULT_DEMO_TITLE, CHECK_TITLE, ERROR_TITLE, GUIDE_TITLE].map(screenTitle)
    expect(new Set(titles).size).toBe(7)
    expect(titles).toContain('Your made-up export | After Hours')
    expect(titles).toContain('Your export at a glance | After Hours')
  })
})

describe('listSummaryText', () => {
  it('gives the conversations and the messages sent in them', () => {
    expect(listSummaryText(150, 917)).toBe('150 conversations · 917 messages sent')
    expect(listSummaryText(1, 1)).toBe('1 conversation · 1 message sent')
    expect(listSummaryText(2, 1234)).toBe('2 conversations · 1,234 messages sent')
  })
})

describe('categoriesText', () => {
  it('puts each category and its count on one line', () => {
    expect(categoriesText([{ category: 'Text', count: 7 }, { category: 'Albums', count: 2 }])).toBe('Text (7) · Albums (2)')
    expect(categoriesText([{ category: 'Photos and video', count: 1234 }])).toBe('Photos and video (1,234)')
  })
})

describe('weekCellRange', () => {
  it('names the hour as a range, and wraps the last hour to midnight', () => {
    expect(weekCellRange('Tuesday', 23)).toBe('Tuesday 23:00 to 00:00')
    expect(weekCellRange('Friday', 9)).toBe('Friday 09:00 to 10:00')
    expect(weekCellRange('Sunday', 0)).toBe('Sunday 00:00 to 01:00')
  })
})

describe('skylineHeadline', () => {
  const week = { state: 'full' as const, messages: 1234, night: 3, conversations: 2, windows: 3 }

  it('names the year the busiest complete week is the busiest of', () => {
    expect(skylineHeadline('3 June 2024', week, true, 2024)).toBe('The week of 3 June 2024 was the busiest complete week of 2024, with 1,234 messages.')
    expect(skylineHeadline('3 June 2024', week, false, 2024)).toBe('Week of 3 June 2024: 1,234 messages.')
  })

  it('says a week the export does not reach is not in it, and never gives it a count', () => {
    const lot = { ...week, state: 'outside' as const, messages: 0, night: 0, conversations: 0, windows: 0 }
    expect(skylineHeadline('1 January 2024', lot, false, 2024)).toBe('Week of 1 January 2024: not in your export.')
    expect(skylineValueText('1 January 2024', lot)).toBe('Week of 1 January 2024, not in your export')
    expect(skylineStateText('outside')).toBe('not in your export')
  })
})

describe('skylineDetail', () => {
  const week = { state: 'full' as const, messages: 10, night: 3, conversations: 2, windows: 3 }

  it('counts the conversations of the whole week apart from the night messages', () => {
    // Two conversations had messages that week, but nothing says both had a night message, so the two numbers sit in separate sentences.
    expect(skylineDetail(week, 1)).toBe('Across 2 conversations that week. 3 sent at night (18:00 to 06:00). 3 lit windows, one for each night message.')
  })

  it('says none were sent at night and lights no window', () => {
    expect(skylineDetail({ ...week, night: 0, windows: 0 }, 1)).toBe('Across 2 conversations that week. None sent at night (18:00 to 06:00).')
  })

  it('names the shared scale and the partial week', () => {
    expect(skylineDetail({ ...week, state: 'partial', conversations: 1, night: 1, windows: 1 }, 3)).toBe(
      'Across 1 conversation that week. 1 sent at night (18:00 to 06:00). 1 lit window, one for every 3 night messages or fewer. Partial week: the chat report covers only part of it.',
    )
  })
})

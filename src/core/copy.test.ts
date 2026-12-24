import { describe, expect, it } from 'vitest'
import { skylineDetail } from './copy'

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

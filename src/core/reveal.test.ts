import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyze, load } from './analyze'
import { textCutText } from './copy'
import { conversationDetail } from './detail'
import { maskContacts, revealText, TEXT_LIMIT } from './reveal'

const one = (text: string) => load({ chat_report: { conversations: [{ messages: [{ time: '2024-01-02T09:00:00Z', type: 'Text', body: { text } }] }] } })

describe('maskContacts', () => {
  it.each([
    ['call 0151 234 5678 now', 'call [hidden number] now'],
    ['+49 170 1234567', '[hidden number]'],
    ['(555) 123-4567', '[hidden number]'],
    ['0151 - 234 5678', '[hidden number]'],
    ['5 5 5 1 2 3 4 5 6 7', '[hidden number]'],
    ['555.123.4567 or 5551234567', '[hidden number] or [hidden number]'],
    ['0151/234/5678', '[hidden number]'],
    ['0151_234_5678', '[hidden number]'],
    ['０１５１２３４５６７８', '[hidden number]'],
    ['０１５１ ２３４ ５６７８', '[hidden number]'],
    ['٠١٥١٢٣٤٥٦٧٨', '[hidden number]'],
    ['203.0.113.9', '[hidden number]'],
  ])('masks the number: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it.each([
    ['mail me at made.up+tag@example.invalid ok', 'mail me at [hidden email] ok'],
    ['bob@localhost', '[hidden email]'],
    ['(alice@example.com)&token=abc', '[hidden email]'],
    ['alice@www.example.com', '[hidden email]'],
    ['https://example.com/?email=(alice@example.com)&token=private-token end', '[hidden email] end'],
    ['made@up.example.com @handle', '[hidden email] [hidden handle]'],
  ])('masks the whole email token: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it.each([
    ['@x', '[hidden handle]'],
    ['hi @first.last!', 'hi [hidden handle]'],
    ['@a-b_c and @ab.', '[hidden handle] and [hidden handle]'],
    ['find me @made_up_name or @x1', 'find me [hidden handle] or [hidden handle]'],
  ])('masks the whole handle token: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it.each([
    ['example.com?user=alice', '[hidden link]'],
    ['example.fr/alice', '[hidden link]'],
    ['sub.example.co.uk/a#b', '[hidden link]'],
    ['go to example.com/a/b?x=1&y=2#top.', 'go to [hidden link]'],
    ['https://example.invalid/a.b,c, then', '[hidden link] then'],
    ['example.com:8080/x', '[hidden link]'],
    ['visit example.shop now', 'visit [hidden link] now'],
    ['münchen.de', '[hidden link]'],
    ['<alice.example.com>', '[hidden link]'],
    ['"example.com"', '[hidden link]'],
    ['WWW.Example.COM', '[hidden link]'],
    ['www.', '[hidden link]'],
    ['ok.next', '[hidden link]'],
    ['x1.com', '[hidden link]'],
  ])('masks the whole link token: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it('does not mask a sentence end or the listed abbreviations', () => {
    expect(maskContacts('ok. Next one, i.e. this. Fine.')).toBe('ok. Next one, i.e. this. Fine.')
    expect(maskContacts('e.g. U.S.A or a.m. then (p.m.)')).toBe('e.g. U.S.A or a.m. then (p.m.)')
    expect(maskContacts('really?! yes...')).toBe('really?! yes...')
  })

  it('leaves ordinary words, short numbers and a lone at sign alone, and keeps the spacing', () => {
    const text = 'see you at 9,  room 12 at 21:30\non the 3rd, a @ b'
    expect(maskContacts(text)).toBe(text)
  })

  it('finishes quickly on very long input made of dots and punctuation', () => {
    const start = performance.now()
    maskContacts(`www.${'.'.repeat(300_000)}!`)
    maskContacts(`${'!'.repeat(300_000)} www.${'!'.repeat(300_000)}`)
    maskContacts('a. '.repeat(100_000))
    maskContacts('1 '.repeat(100_000))
    expect(performance.now() - start).toBeLessThan(2000)
  })
})

const chat = {
  conversations: [
    {
      messages: [
        { time: '2024-01-02T10:00:00Z', type: 'Text', body: { text: 'second made-up-words' } },
        { time: '2024-01-02T09:00:00Z', type: 'Text', body: { text: 'first, call 0151 234 5678' } },
        { time: '2024-01-02T11:00:00Z', type: 'Image', body: { file: 'made-up.jpg' } },
        { time: '2024-01-02T12:00:00Z', type: 'Text', body: { text: `${'x'.repeat(TEXT_LIMIT - 2)} 0151 234 5678 tail` } },
        { time: '2024-01-02T13:00:00Z', type: 'Text', body: { text: '👍🏽'.repeat(TEXT_LIMIT + 5) } },
      ],
    },
    { messages: [] },
  ],
}

describe('revealText', () => {
  const loaded = load({ chat_report: chat })

  it('is in the same order as the conversation detail, masked, with no text for a photo', () => {
    const revealed = revealText(loaded.model, loaded.texts, 0)
    const detail = conversationDetail(loaded.model, 0, 'UTC')!
    expect(revealed).toHaveLength(detail.messages.length)
    expect(detail.messages.map((m) => m.category)).toEqual(['Text', 'Text', 'Photos and video', 'Text', 'Text'])
    expect(revealed.map((r) => r.text)[0]).toBe('first, call [hidden number]')
    expect(revealed[1].text).toBe('second made-up-words')
    expect(revealed[2]).toEqual({ text: null, length: 0, truncated: false })
  })

  it('masks before cutting, so a number at the limit is never half shown', () => {
    const revealed = revealText(loaded.model, loaded.texts, 0)
    expect(revealed[3].truncated).toBe(true)
    expect(revealed[3].text).not.toMatch(/\d/)
  })

  it('counts and cuts by grapheme, so an emoji with a skin tone is one character', () => {
    const revealed = revealText(loaded.model, loaded.texts, 0)
    expect(revealed[4].length).toBe(TEXT_LIMIT + 5)
    expect(revealed[4].truncated).toBe(true)
    expect([...new Intl.Segmenter().segment(revealed[4].text!)]).toHaveLength(TEXT_LIMIT)
  })

  it('describes the preview and the original length separately, even when masking makes the preview longer', () => {
    const many = one('@ab '.repeat(25))
    const [only] = revealText(many.model, many.texts, 0)
    expect(only.length).toBe(100)
    expect(only.truncated).toBe(true)
    const note = textCutText(TEXT_LIMIT, only.length)
    expect(note).not.toMatch(/280 of 100/)
    expect(note).toContain('100')
    expect(note).toContain('280')
  })

  it('never shows the start of a number that the safe bound cut in half', () => {
    const long = one(`${'a '.repeat(559)}0151 234 5678 tail`)
    const [only] = revealText(long.model, long.texts, 0)
    expect(only.truncated).toBe(true)
    expect(only.text).not.toMatch(/\d/)
    expect(only.length).toBe(1118 + 18)
  })

  it('still reports the original length of a huge message and finishes quickly', () => {
    const huge = one(`www.${'.'.repeat(500_000)}!`)
    const start = performance.now()
    const [only] = revealText(huge.model, huge.texts, 0)
    expect(performance.now() - start).toBeLessThan(2000)
    expect(only.length).toBe(500_005)
    expect(only.text).not.toContain('www')
  })

  it('answers with an empty list for an empty or unknown conversation', () => {
    expect(revealText(loaded.model, loaded.texts, 1)).toEqual([])
    expect(revealText(loaded.model, loaded.texts, 9)).toEqual([])
  })

  it('keeps no text for an empty string', () => {
    expect(one('').texts[0]).toEqual([null])
  })
})

describe('without Intl.Segmenter', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('still loads and counts characters', async () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined })
    vi.resetModules()
    const fresh = await import('./reveal')
    const loadedNow = one('hello there')
    expect(fresh.revealText(loadedNow.model, loadedNow.texts, 0)[0]).toEqual({ text: 'hello there', length: 11, truncated: false })
  })
})

describe('what text may reach the main thread', () => {
  it('never appears in the analysis or in the conversation detail', () => {
    const planted = 'planted-secret-words'
    const reports = { chat_report: { conversations: [{ messages: [{ time: '2024-01-02T09:00:00Z', type: 'Text', body: { text: planted } }] }] } }
    const loaded = load(reports)
    expect(JSON.stringify(analyze(reports))).not.toContain(planted)
    expect(JSON.stringify(conversationDetail(loaded.model, 0, 'UTC'))).not.toContain(planted)
    expect(JSON.stringify(loaded.model)).not.toContain(planted)
    expect(JSON.stringify(revealText(loaded.model, loaded.texts, 0))).toContain(planted)
  })
})

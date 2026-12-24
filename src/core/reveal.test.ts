import { describe, expect, it } from 'vitest'
import { analyze, load } from './analyze'
import { conversationDetail } from './detail'
import { textCutText } from './copy'
import { maskContacts, revealText, TEXT_LIMIT } from './reveal'

describe('maskContacts', () => {
  it.each([
    ['call 0151 234 5678 now', 'call [hidden number] now'],
    ['+49 170 1234567', '[hidden number]'],
    ['(555) 123-4567', '[hidden number]'],
    ['5 5 5 1 2 3 4 5 6 7', '[hidden number]'],
    ['555.123.4567 or 5551234567', '[hidden number] or [hidden number]'],
    ['mail me at made.up+tag@example.invalid ok', 'mail me at [hidden email] ok'],
    ['see https://example.invalid/path?q=1 and www.example.invalid', 'see [hidden link] and [hidden link]'],
    ['example.com/x is mine', '[hidden link] is mine'],
    ['find me @made_up_name or @x1', 'find me [hidden handle] or [hidden handle]'],
    ['made@up.example.com @handle', '[hidden email] [hidden handle]'],
  ])('%s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it.each([
    ['example.com?user=alice', '[hidden link]'],
    ['example.fr/alice', '[hidden link]'],
    ['sub.example.co.uk/a#b', '[hidden link]'],
    ['go to example.com/a/b?x=1&y=2#top.', 'go to [hidden link].'],
    ['https://example.invalid/a.b,c, then', '[hidden link], then'],
    ['example.com:8080/x', '[hidden link]'],
    ['visit example.shop now', 'visit [hidden link] now'],
  ])('masks the whole link: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it.each([
    ['@x', '[hidden handle]'],
    ['hi @first.last!', 'hi [hidden handle]!'],
    ['@a-b_c and @ab.', '[hidden handle] and [hidden handle].'],
    ['@first.last2.x', '[hidden handle]'],
    ['first.last@example.invalid @x', '[hidden email] [hidden handle]'],
  ])('masks the whole handle: %s', (input, expected) => {
    expect(maskContacts(input)).toBe(expected)
  })

  it('does not mask a sentence end or common abbreviations', () => {
    expect(maskContacts('ok. Next one, i.e. this. Fine.')).toBe('ok. Next one, i.e. this. Fine.')
    expect(maskContacts('e.g. U.S.A or a.m. then')).toBe('e.g. U.S.A or a.m. then')
  })

  it('leaves ordinary words and short numbers alone', () => {
    expect(maskContacts('see you at 9, room 12 at 21:30 on the 3rd')).toBe('see you at 9, room 12 at 21:30 on the 3rd')
    expect(maskContacts('a @ b')).toBe('a @ b')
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
    const revealed = revealText(loaded.model, loaded.texts, 0)!
    const detail = conversationDetail(loaded.model, 0, 'UTC')!
    expect(revealed).toHaveLength(detail.messages.length)
    expect(detail.messages.map((m) => m.category)).toEqual(['Text', 'Text', 'Photos and video', 'Text', 'Text'])
    expect(revealed.map((r) => r.text)[0]).toBe('first, call [hidden number]')
    expect(revealed[1].text).toBe('second made-up-words')
    expect(revealed[2]).toEqual({ text: null, length: 0, truncated: false })
  })

  it('masks before cutting, so a number at the limit is never half shown', () => {
    const revealed = revealText(loaded.model, loaded.texts, 0)!
    expect(revealed[3].truncated).toBe(true)
    expect(revealed[3].text).not.toMatch(/\d/)
  })

  it('counts and cuts by grapheme, so an emoji with a skin tone is one character', () => {
    const revealed = revealText(loaded.model, loaded.texts, 0)!
    expect(revealed[4].length).toBe(TEXT_LIMIT + 5)
    expect(revealed[4].truncated).toBe(true)
    expect([...new Intl.Segmenter().segment(revealed[4].text!)]).toHaveLength(TEXT_LIMIT)
  })

  it('describes the preview and the original length separately, even when masking makes the preview longer', () => {
    const many = load({ chat_report: { conversations: [{ messages: [{ time: '2024-01-02T09:00:00Z', type: 'Text', body: { text: '@ab '.repeat(25) } }] }] } })
    const [only] = revealText(many.model, many.texts, 0)!
    expect(only.length).toBe(100)
    expect(only.truncated).toBe(true)
    const note = textCutText(TEXT_LIMIT, only.length)
    expect(note).not.toMatch(/280 of 100/)
    expect(note).toContain('100')
    expect(note).toContain('280')
  })

  it('is null for an empty or unknown conversation', () => {
    expect(revealText(loaded.model, loaded.texts, 1)).toBeNull()
    expect(revealText(loaded.model, loaded.texts, 9)).toBeNull()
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

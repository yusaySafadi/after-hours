import { describe, expect, it } from 'vitest'
import { analyze, analyzeFiles, ExportProblem, load, loadFiles, MAX_REPORT_BYTES, PROBLEM_TEXT, reportTooBig, type Analysis, type ExportFile } from './analyze'
import { MESSAGE_KEYS, normaliseChat } from './normalise'
import { revealText } from './reveal'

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
      timeZone: 'UTC',
      conversationCount: 2,
      totalMessages: 5,
      unknownTypeCount: 0,
      firstAt: Date.UTC(2024, 0, 5, 10, 0),
      lastAt: Date.UTC(2024, 2, 31, 0, 1),
      firstDate: '2024-01-05',
      lastDate: '2024-03-31',
      week: { cells: expect.any(Array), spread: expect.any(Array), max: 2 },
      timeline: {
        day: expect.any(Array),
        week: expect.any(Array),
        month: [
          { start: '2024-01-01', count: 1, state: 'partial' },
          { start: '2024-02-01', count: 0, state: 'full' },
          { start: '2024-03-01', count: 4, state: 'full' },
        ],
      },
      conversations: [
        { key: 0, startAt: Date.UTC(2024, 2, 30, 23, 59), startDate: '2024-03-30', startTime: '23:59', size: 3, spanMs: 120000 },
        { key: 1, startAt: Date.UTC(2024, 0, 5, 10, 0), startDate: '2024-01-05', startTime: '10:00', size: 2, spanMs: 7_394_340_000 },
      ],
      hourCounts: null,
      hourCell: null,
      coverage: [
        { report: 'chat_report', label: 'Chat report', state: 'read', firstDate: '2024-01-05', lastDate: '2024-03-31' },
        { report: 'location_report', label: 'Location report', state: 'missing', firstDate: null, lastDate: null },
        { report: 'login_report', label: 'Login report', state: 'missing', firstDate: null, lastDate: null },
        { report: 'right_now_report', label: 'Right Now report', state: 'missing', firstDate: null, lastDate: null },
      ],
      problems: [],
    })
  })

  it('counts duplicates only when the content is the same too', () => {
    const t = '2024-01-01T00:00:00Z'
    const result = analyze({
      chat_report: { conversations: [{ messages: [msg(t, 'a'), msg(t, 'b'), msg(t, 'a', 'Album'), msg(t, 'a')] }] },
    })
    expect(result.totalMessages).toBe(3)
  })

  it('counts messages without a type as unknown type, once per duplicate record', () => {
    const t = '2024-01-01T00:00:00Z'
    const typeless = { time: t, type: null, body: null }
    const result = analyze({
      chat_report: { conversations: [{ messages: [typeless, typeless, { time: '2024-01-01T00:00:01Z' }, msg(t, 'a')] }] },
    })
    expect(result.totalMessages).toBe(3)
    expect(result.unknownTypeCount).toBe(2)
  })

  it('does not call a type unknown just because this app does not recognise it', () => {
    const result = analyze({ chat_report: { conversations: [{ messages: [msg('2024-01-01T00:00:00Z', 'a', 'SomethingNew')] }] } })
    expect(result.unknownTypeCount).toBe(0)
  })

  it('returns an empty range for an export with no messages', () => {
    expect(analyze({ chat_report: { conversations: [] } })).toMatchObject({ totalMessages: 0, firstAt: null, lastAt: null })
  })

  it('counts only conversations with at least one message', () => {
    const t = '2024-01-01T00:00:00Z'
    const result = analyze({ chat_report: { conversations: [{ messages: [msg(t, 'a')] }, { messages: [] }, { messages: [] }] } })
    expect(result.conversationCount).toBe(1)
    expect(result.conversations).toHaveLength(1)
    expect(analyze({ chat_report: { conversations: [{ messages: [] }] } })).toMatchObject({ conversationCount: 0, conversations: [] })
  })

  it('skips unreadable records and conversations and says so without any value', () => {
    const result = analyze({
      chat_report: { conversations: [{ messages: [{ time: 'not a time' }, msg('2024-01-01T00:00:00Z', 'a')] }, {}, null] },
    })
    expect(result.totalMessages).toBe(1)
    expect(result.problems).toEqual([
      { report: 'chat_report', reason: 'messages-skipped' },
      { report: 'chat_report', reason: 'conversations-skipped' },
    ])
    for (const problem of result.problems) expect(PROBLEM_TEXT[problem.reason]).not.toMatch(/\d/)
  })

  it('explains what is wrong when the chat report is missing or malformed', () => {
    expect(() => analyze({})).toThrow(/chat_report\.json/)
    expect(() => analyze({ chat_report: { conversations: 'nope' } })).toThrow(ExportProblem)
    expect(() => analyze({ chat_report: { conversations: 'nope' } })).toThrow(/chat report was skipped/)
  })
})

const file = (name: string, text: string): ExportFile => ({ name, text: async () => text })

describe('analyzeFiles', () => {
  it('reads the chat report wherever it sits in the folder and ignores every other file', async () => {
    const files = [
      file('account_report.json', 'this is never read'),
      file('chat_report.json', JSON.stringify(fixture.chat_report)),
      { name: 'photo.jpg', text: async () => Promise.reject(new Error('media must not be opened')) },
    ]
    expect((await analyzeFiles(files)).totalMessages).toBe(5)
  })

  it('refuses a chat report over the size limit without reading it, and skips an oversized other report', async () => {
    const limit = 1024 * 1024
    const unread = (name: string): ExportFile => ({ name, size: limit + 1, text: () => Promise.reject(new Error('must not be read')) })
    await expect(loadFiles([unread('chat_report.json')], undefined, limit)).rejects.toThrow(reportTooBig(limit))
    const chat = file('chat_report.json', JSON.stringify(fixture.chat_report))
    const loaded = await loadFiles([chat, unread('location_report.json')], undefined, limit)
    expect(loaded.model.conversations.length).toBeGreaterThan(0)
    expect(MAX_REPORT_BYTES).toBe(500 * 1024 * 1024)
  })

  it('names what was expected when the folder has no chat report', async () => {
    await expect(analyzeFiles([file('account_report.json', '{}')])).rejects.toThrow(/expects a file named chat_report\.json/)
    await expect(analyzeFiles([])).rejects.toThrow(/chat_report\.json/)
  })

  it('names the report and not its content when it is not valid JSON', async () => {
    const secret = 'planted-secret-value'
    const error = await analyzeFiles([file('chat_report.json', `{"conversations": [ ${secret}`)]).catch((e: Error) => e)
    expect(error).toBeInstanceOf(ExportProblem)
    expect((error as Error).message).toMatch(/chat_report\.json/)
    expect((error as Error).message).not.toContain(secret)
  })
})

describe('allowlist', () => {
  const planted = [
    'planted-hiv-status',
    '203.0.113.77',
    'planted-profile-note',
    'Planted Display Name',
    'planted-device-id',
    'planted+phone@example.invalid',
    'planted-push-token',
    '48.123456789',
  ]
  const [hiv, ip, note, name, device, contact, push, lat] = planted

  const dirty = {
    hivStatus: hiv,
    ipAddress: ip,
    deviceId: device,
    prefsPhrases: [contact],
    mediaFiles: [push],
    conversations: [
      {
        isMuted: false,
        title: name,
        profileNote: note,
        messages: [
          {
            time: '2024-05-01T20:00:00.000Z',
            type: 'Location',
            sender: name,
            retracted: false,
            reactions: [{ emoji: contact }],
            hivStatus: hiv,
            ipAddress: ip,
            body: { lat, lon: lat, text: note, displayName: name },
          },
          { time: '2024-05-01T20:01:00.000Z', type: device, body: { text: contact }, pushToken: push },
          { time: '2024-05-01T20:02:00.000Z', type: null, body: null, note },
        ],
      },
    ],
  }

  const otherReports = {
    location_report: {
      ipAddress: ip,
      locations: [{ timestampUTC: '2024-02-01T08:00:00.000Z', location: { lat: 48.123456789, lon: 11.123456789, city: name }, ipAddress: ip }],
    },
    login_report: {
      loginActivity: [{ timestamp: '2024-04-02 09:30:15.250', deviceId: device, ipAddress: ip, userAgent: push, hivStatus: hiv }],
    },
    right_now_report: { posts: [{ posted: '2024-03-03T03:03:03Z', lat, lon: lat, texts: [note], displayName: name, contact }] },
  }

  function keysOf(value: unknown, into = new Set<string>()) {
    if (Array.isArray(value)) value.forEach((v) => keysOf(v, into))
    else if (typeof value === 'object' && value !== null) {
      for (const [key, v] of Object.entries(value)) {
        into.add(key)
        keysOf(v, into)
      }
    }
    return into
  }

  it('copies only allowlisted fields into the model', () => {
    const { model } = normaliseChat(dirty)
    expect([...keysOf(model)].sort()).toEqual(['at', 'conversations', 'messages', 'type'])
    for (const message of model.conversations[0].messages) expect(Object.keys(message).sort()).toEqual([...MESSAGE_KEYS].sort())
    const text = JSON.stringify(model)
    for (const value of planted) expect(text).not.toContain(value)
  })

  it('keeps text only for Text messages, so no other body text can be revealed', () => {
    const { model, texts } = normaliseChat(dirty)
    expect(texts[0]).toEqual([null, null, null])
    expect(JSON.stringify(revealText(model, texts, 0))).not.toContain(note)
    expect(JSON.stringify(revealText(model, texts, 0))).not.toContain(contact)
  })

  it('puts no field or value outside the allowlist into what analysis returns', () => {
    const result: Analysis = analyze({ chat_report: dirty, ...otherReports })
    expect([...keysOf(result)].sort()).toEqual(
      [
        'cells',
        'conversationCount',
        'count',
        'day',
        'start',
        'timeline',
        'conversations',
        'key',
        'size',
        'spanMs',
        'spread',
        'startAt',
        'startDate',
        'startTime',
        'coverage',
        'firstAt',
        'firstDate',
        'hourCell',
        'hourCounts',
        'label',
        'lastAt',
        'lastDate',
        'max',
        'month',
        'problems',
        'report',
        'state',
        'timeZone',
        'totalMessages',
        'unknownTypeCount',
        'week',
      ].sort(),
    )
    const text = JSON.stringify(result)
    for (const value of planted) expect(text).not.toContain(value)
    expect(text).not.toContain('48.1234')
    expect(result.totalMessages).toBe(3)
    expect(result.unknownTypeCount).toBe(1)
    expect(result.coverage.map((row) => [row.report, row.firstDate, row.lastDate])).toEqual([
      ['chat_report', '2024-05-01', '2024-05-01'],
      ['location_report', '2024-02-01', '2024-02-01'],
      ['login_report', '2024-04-02', '2024-04-02'],
      ['right_now_report', '2024-03-03', '2024-03-03'],
    ])
  })

  it('keeps only a start, an end and a state from each other report', () => {
    const { others } = load({ chat_report: dirty, ...otherReports })
    for (const coverage of others) expect(Object.keys(coverage).sort()).toEqual(['first', 'last', 'report', 'state'])
    const text = JSON.stringify(others)
    for (const value of planted) expect(text).not.toContain(value)
  })

  it('never keeps a type label it does not know', () => {
    const { model } = normaliseChat(dirty)
    expect(model.conversations[0].messages.map((m) => m.type)).toEqual(['Location', 'Other', null])
  })

  it('treats type labels that match built-in object properties as Other', () => {
    const labels = ['constructor', 'toString', '__proto__', 'hasOwnProperty']
    const chat = {
      conversations: [{ messages: labels.map((type, i) => ({ time: `2026-01-0${i + 1}T00:00:00Z`, type, body: 'x' })) }],
    }
    const { model } = normaliseChat(chat)
    expect(model.conversations[0].messages.map((m) => m.type)).toEqual(['Other', 'Other', 'Other', 'Other'])
  })
})

import { describe, expect, it } from 'vitest'
import { analyze, analyzeFiles, problemText, type ExportFile } from './analyze'
import { COVERAGE_STATE_TEXT, coverageDates, historyStartsText, PANEL_ITEMS, PANEL_TITLE, VIEWING_ZONE_RULE } from './copy'
import { demoExport } from './demo'

const chat = { conversations: [{ messages: [{ time: '2024-06-15T12:00:00Z', type: 'Text', body: { text: 'a' } }] }] }
const row = (result: ReturnType<typeof analyze>, report: string) => result.coverage.find((r) => r.report === report)!

describe('coverage', () => {
  it('reads one timestamp per record from each report, whatever the order', () => {
    const result = analyze({
      chat_report: chat,
      location_report: { locations: [{ timestampUTC: '2025-02-01T00:00:00.000Z' }, { timestampUTC: '2023-12-31T23:30:00.000Z' }, { timestampUTC: '2024-07-01T00:00:00Z' }] },
      login_report: { loginActivity: [{ timestamp: '2026-01-02 03:04:05.678' }, { timestamp: '2025-12-30 22:00:00.000' }] },
      right_now_report: { posts: [{ posted: '2024-01-01T00:00:00Z' }] },
    })
    expect(row(result, 'location_report')).toMatchObject({ state: 'read', firstDate: '2023-12-31', lastDate: '2025-02-01' })
    expect(row(result, 'login_report')).toMatchObject({ state: 'read', firstDate: '2025-12-30', lastDate: '2026-01-02' })
    expect(row(result, 'right_now_report')).toMatchObject({ state: 'read', firstDate: '2024-01-01', lastDate: '2024-01-01' })
  })

  it('reads a login time with no zone as UTC, not as the time zone of the machine', () => {
    const login = { loginActivity: [{ timestamp: '2026-03-10 23:30:00.000' }] }
    expect(row(analyze({ chat_report: chat, login_report: login }, { timeZone: 'UTC' }), 'login_report').firstDate).toBe('2026-03-10')
    expect(row(analyze({ chat_report: chat, login_report: login }, { timeZone: 'Pacific/Auckland' }), 'login_report').firstDate).toBe('2026-03-11')
    expect(row(analyze({ chat_report: chat, login_report: login }, { timeZone: 'Pacific/Pago_Pago' }), 'login_report').firstDate).toBe('2026-03-10')
  })

  it('moves every date with the viewing time zone, near midnight and across daylight saving', () => {
    const reports = {
      chat_report: { conversations: [{ messages: [{ time: '2024-03-30T23:30:00Z', type: 'Text' }, { time: '2024-03-31T00:30:00Z', type: 'Text' }] }] },
      location_report: { locations: [{ timestampUTC: '2024-03-30T23:30:00Z' }, { timestampUTC: '2024-03-31T00:30:00Z' }] },
    }
    const utc = analyze(reports, { timeZone: 'UTC' })
    const berlin = analyze(reports, { timeZone: 'Europe/Berlin' })
    expect([row(utc, 'chat_report').firstDate, row(utc, 'chat_report').lastDate]).toEqual(['2024-03-30', '2024-03-31'])
    expect([row(berlin, 'chat_report').firstDate, row(berlin, 'chat_report').lastDate]).toEqual(['2024-03-31', '2024-03-31'])
    expect([row(berlin, 'location_report').firstDate, row(berlin, 'location_report').lastDate]).toEqual(['2024-03-31', '2024-03-31'])
  })

  it('shows an empty report as read and empty, and a report that is not there as missing', () => {
    const result = analyze({ chat_report: chat, location_report: { locations: [] }, login_report: { loginActivity: [] } })
    expect(row(result, 'location_report')).toEqual({ report: 'location_report', label: 'Location report', state: 'read', firstDate: null, lastDate: null })
    expect(row(result, 'login_report')).toMatchObject({ state: 'read', firstDate: null })
    expect(row(result, 'right_now_report')).toMatchObject({ state: 'missing', firstDate: null })
    expect(result.coverage).toHaveLength(4)
    expect(result.problems).toEqual([])
  })

  it('shows an empty chat report as empty too', () => {
    const result = analyze({ chat_report: { conversations: [] } })
    expect(row(result, 'chat_report')).toMatchObject({ state: 'read', firstDate: null, lastDate: null })
  })

  it('marks a broken report and a broken record without printing any value', () => {
    const secret = 'planted-secret-value'
    const result = analyze({
      chat_report: chat,
      location_report: { places: [secret] },
      login_report: { loginActivity: [{ timestamp: secret }, { timestamp: '2025-01-01 00:00:00.000' }, 7] },
      right_now_report: null,
    })
    expect(row(result, 'location_report')).toMatchObject({ state: 'unreadable', firstDate: null })
    expect(row(result, 'right_now_report').state).toBe('unreadable')
    expect(row(result, 'login_report')).toMatchObject({ state: 'read', firstDate: '2025-01-01' })
    expect(result.problems).toEqual([
      { report: 'location_report', reason: 'report-unreadable' },
      { report: 'login_report', reason: 'records-skipped' },
      { report: 'right_now_report', reason: 'report-unreadable' },
    ])
    for (const problem of result.problems) {
      expect(problemText(problem)).not.toContain(secret)
      expect(problemText(problem)).not.toMatch(/\d/)
    }
  })

  it('reads the other reports from files and treats invalid JSON as unreadable', async () => {
    const file = (name: string, text: string): ExportFile => ({ name, text: async () => text })
    const result = await analyzeFiles([
      file('chat_report.json', JSON.stringify(chat)),
      file('location_report.json', JSON.stringify({ locations: [{ timestampUTC: '2024-01-01T00:00:00Z' }] })),
      file('login_report.json', '{ planted-secret'),
      file('account_report.json', 'never read'),
    ])
    expect(row(result, 'location_report').firstDate).toBe('2024-01-01')
    expect(row(result, 'login_report').state).toBe('unreadable')
    expect(row(result, 'right_now_report').state).toBe('missing')
    expect(JSON.stringify(result)).not.toContain('planted-secret')
  })

  it('makes the demo show every state: dates, one empty report and a different window per report', () => {
    const result = analyze(demoExport())
    expect(result.coverage.map((r) => r.state)).toEqual(['read', 'read', 'read', 'read'])
    expect(row(result, 'right_now_report').firstDate).toBeNull()
    const starts = result.coverage.filter((r) => r.firstDate).map((r) => r.firstDate)
    expect(new Set(starts).size).toBe(3)
  })
})

describe('coverage wording', () => {
  const all = [historyStartsText('5 January 2024'), PANEL_TITLE, ...PANEL_ITEMS, ...Object.values(COVERAGE_STATE_TEXT)].join('\n')

  it('never implies that the history starts when the person joined', () => {
    expect(all).not.toMatch(/join|sign|account|since you|created|registered|member|began using/i)
    expect(historyStartsText('5 January 2024')).toMatch(/^Chat history starts on 5 January 2024\./)
  })

  it('says the export only holds sent messages and what that rules out', () => {
    expect(PANEL_ITEMS[0]).toMatch(/only holds the messages you sent/)
    expect(PANEL_ITEMS.join(' ')).toMatch(/reply rates/)
  })

  it('warns that hours follow the chosen zone and that deleted messages can remain', () => {
    expect(PANEL_ITEMS.join(' ')).toContain(VIEWING_ZONE_RULE)
    expect(PANEL_ITEMS.join(' ')).toMatch(/the export can still hold messages you deleted/)
  })

  it('uses plain words and no em dash', () => {
    expect(all).not.toContain('\u2014')
    expect(coverageDates('1 May 2024', '1 May 2024')).toBe('Only 1 May 2024')
    expect(coverageDates('1 May 2024', '2 May 2024')).toBe('1 May 2024 to 2 May 2024')
  })
})

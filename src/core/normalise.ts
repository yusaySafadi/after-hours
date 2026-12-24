export type MessageType = 'Text' | 'Album' | 'Photo or video' | 'Location' | 'Other'

// The only fields that ever leave the importer (ADR 0003). Adding one is a deliberate change here.
export type Message = { at: number; type: MessageType | null }
export type Conversation = { messages: Message[] }
export type ChatModel = { conversations: Conversation[] }
// Message text, kept apart from the model and parallel to it (ADR 0012). It stays in the worker and never enters an Analysis.
export type ChatTexts = (string | null)[][]

export const MESSAGE_KEYS = ['at', 'type'] as const

export const REPORTS = [
  { report: 'chat_report', label: 'Chat report' },
  { report: 'location_report', label: 'Location report' },
  { report: 'login_report', label: 'Login report' },
  { report: 'right_now_report', label: 'Right Now report' },
] as const

export type ReportName = (typeof REPORTS)[number]['report']
export type OtherReportName = Exclude<ReportName, 'chat_report'>

// The only part of a report other than chat that is read: the one timestamp per record that coverage needs (ADR 0003).
const COVERAGE_FIELDS: Record<OtherReportName, { list: string; time: string }> = {
  location_report: { list: 'locations', time: 'timestampUTC' },
  login_report: { list: 'loginActivity', time: 'timestamp' },
  right_now_report: { list: 'posts', time: 'posted' },
}

export type Coverage = { report: OtherReportName; state: 'read' | 'missing' | 'unreadable'; first: number | null; last: number | null }

export type Problem = {
  report: ReportName
  reason: 'conversations-skipped' | 'messages-skipped' | 'records-skipped' | 'report-unreadable'
}

export const PROBLEM_TEXT: Record<Problem['reason'], string> = {
  'conversations-skipped': 'Some conversations in the chat report could not be read and were skipped.',
  'messages-skipped': 'Some messages in the chat report had no readable time and were skipped.',
  'records-skipped': 'Some entries had no readable time and were left out of the dates.',
  'report-unreadable': 'This report could not be read and was skipped.',
}

export function problemText({ report, reason }: Problem) {
  if (reason === 'conversations-skipped' || reason === 'messages-skipped') return PROBLEM_TEXT[reason]
  const label = REPORTS.find((r) => r.report === report)?.label ?? 'A report'
  return `${label}: ${PROBLEM_TEXT[reason]}`
}

const TYPE_LABELS: Record<string, MessageType> = {
  Text: 'Text',
  Album: 'Album',
  ExpiringAlbumV2: 'Album',
  AlbumContentReply: 'Album',
  AlbumContentReaction: 'Album',
  Image: 'Photo or video',
  ExpiringImage: 'Photo or video',
  Video: 'Photo or video',
  Location: 'Location',
}

export class ExportProblem extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const ZONELESS = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/

// Some reports write UTC times with no zone, which Date.parse would read as local time.
function parseInstant(value: unknown) {
  if (typeof value !== 'string') return NaN
  const m = ZONELESS.exec(value)
  if (!m) return Date.parse(value)
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number)
  return Date.UTC(year, month - 1, day, hour, minute, second, Number((m[7] ?? '0').padEnd(3, '0')))
}

export function normaliseCoverage(report: OtherReportName, raw: unknown): { coverage: Coverage; problems: Problem[] } {
  if (raw === undefined) return { coverage: { report, state: 'missing', first: null, last: null }, problems: [] }
  const { list, time } = COVERAGE_FIELDS[report]
  if (!isRecord(raw) || !Array.isArray(raw[list])) {
    return {
      coverage: { report, state: 'unreadable', first: null, last: null },
      problems: [{ report, reason: 'report-unreadable' }],
    }
  }
  let first: number | null = null
  let last: number | null = null
  let skipped = false
  for (const record of raw[list] as unknown[]) {
    const at = isRecord(record) ? parseInstant(record[time]) : NaN
    if (Number.isNaN(at)) {
      skipped = true
      continue
    }
    if (first === null || at < first) first = at
    if (last === null || at > last) last = at
  }
  return {
    coverage: { report, state: 'read', first, last },
    problems: skipped ? [{ report, reason: 'records-skipped' }] : [],
  }
}

export function normaliseChat(chat: unknown): { model: ChatModel; texts: ChatTexts; problems: Problem[] } {
  if (!isRecord(chat) || !Array.isArray(chat.conversations)) {
    throw new ExportProblem('The chat report was skipped because it is not shaped like a Grindr chat report. There is no list of conversations in it.')
  }

  const problems = new Set<Problem['reason']>()
  const conversations: Conversation[] = []
  const texts: ChatTexts = []

  for (const raw of chat.conversations as unknown[]) {
    if (!isRecord(raw) || !Array.isArray(raw.messages)) {
      problems.add('conversations-skipped')
      continue
    }
    const seen = new Set<string>()
    const messages: Message[] = []
    const words: (string | null)[] = []
    for (const record of raw.messages as unknown[]) {
      if (!isRecord(record) || typeof record.time !== 'string' || Number.isNaN(Date.parse(record.time))) {
        problems.add('messages-skipped')
        continue
      }
      const at = Date.parse(record.time)
      const label = typeof record.type === 'string' ? record.type : null
      // The content is used to spot a duplicate record; only a text message's words are kept, apart from the model (ADR 0012).
      const key = `${at}|${JSON.stringify(record.type ?? null)}|${JSON.stringify(record.body ?? null)}`
      if (seen.has(key)) continue
      seen.add(key)
      messages.push({ at, type: label === null ? null : (Object.hasOwn(TYPE_LABELS, label) ? TYPE_LABELS[label] : 'Other') })
      words.push(label === 'Text' && isRecord(record.body) && typeof record.body.text === 'string' && record.body.text !== '' ? record.body.text : null)
    }
    conversations.push({ messages })
    texts.push(words)
  }

  return { model: { conversations }, texts, problems: [...problems].map((reason) => ({ report: 'chat_report', reason })) }
}

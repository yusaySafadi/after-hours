import {
  ExportProblem,
  normaliseChat,
  normaliseCoverage,
  REPORTS,
  type ChatModel,
  type Coverage,
  type OtherReportName,
  type Problem,
  type ReportName,
} from './normalise'
import { conversationRows, type ConversationRow } from './conversations'
import { weekCounts, type Week } from './heatmap'
import { timeline, type TimelineMonth } from './timeline'
import { localTime } from './time'

export { DEFAULT_SORT, sortRows, spanText, type ConversationRow, type SortDirection, type SortKey } from './conversations'
export { legendSteps, rampStep, WEEKDAYS, type LegendStep, type Week } from './heatmap'
export { ExportProblem, PROBLEM_TEXT, problemText, type Problem, type ReportName } from './normalise'
export { localTime, nightOf, type LocalTime } from './time'

export type CoverageRow = {
  report: ReportName
  label: string
  state: 'read' | 'missing' | 'unreadable'
  firstDate: string | null
  lastDate: string | null
}

export type Analysis = {
  timeZone: string
  conversationCount: number
  totalMessages: number
  unknownTypeCount: number
  firstAt: number | null
  lastAt: number | null
  firstDate: string | null
  lastDate: string | null
  week: Week
  timeline: TimelineMonth[]
  conversations: ConversationRow[]
  coverage: CoverageRow[]
  problems: Problem[]
}

export class WrongPassword extends ExportProblem {}

export type ExportFile ={ name: string; text(): Promise<string> }
export type Loaded = { model: ChatModel; others: Coverage[]; problems: Problem[] }
export type Options = { timeZone?: string }
export type Reports = { chat_report?: unknown } & Partial<Record<OtherReportName, unknown>>

const OTHER_REPORTS = REPORTS.filter((r) => r.report !== 'chat_report').map((r) => r.report as OtherReportName)

// Plain data in, plain data out, so it runs the same in tests and in the worker.
export function analyze(reports: Reports, options: Options = {}): Analysis {
  return view(load(reports), options.timeZone ?? 'UTC')
}

export function load(reports: Reports): Loaded {
  if (reports.chat_report === undefined) throw new ExportProblem(missingChatReport)
  const chat = normaliseChat(reports.chat_report)
  const others: Coverage[] = []
  const problems = [...chat.problems]
  for (const report of OTHER_REPORTS) {
    const result = normaliseCoverage(report, reports[report])
    others.push(result.coverage)
    problems.push(...result.problems)
  }
  return { model: chat.model, others, problems }
}

export function view({ model, others, problems }: Loaded, timeZone: string): Analysis {
  let totalMessages = 0
  let unknownTypeCount = 0
  let firstAt: number | null = null
  let lastAt: number | null = null
  for (const conversation of model.conversations) {
    for (const { at, type } of conversation.messages) {
      totalMessages++
      if (type === null) unknownTypeCount++
      if (firstAt === null || at < firstAt) firstAt = at
      if (lastAt === null || at > lastAt) lastAt = at
    }
  }

  const day = (at: number | null) => (at === null ? null : localTime(at, timeZone).date)
  const label = (report: ReportName) => REPORTS.find((r) => r.report === report)!.label
  const coverage: CoverageRow[] = [
    { report: 'chat_report', label: label('chat_report'), state: 'read', firstDate: day(firstAt), lastDate: day(lastAt) },
    ...others.map(({ report, state, first, last }) => ({ report, label: label(report), state, firstDate: day(first), lastDate: day(last) })),
  ]

  return {
    timeZone,
    conversationCount: model.conversations.filter((c) => c.messages.length > 0).length,
    totalMessages,
    unknownTypeCount,
    firstAt,
    lastAt,
    firstDate: day(firstAt),
    lastDate: day(lastAt),
    week: weekCounts(model, timeZone),
    timeline: timeline(model, others, timeZone),
    conversations: conversationRows(model, timeZone),
    coverage,
    problems,
  }
}

const missingChatReport =
  'There is no chat report in what you chose. After Hours expects a file named chat_report.json, which sits in the chat_report folder of a Grindr export.'

export const STEP = {
  opening: 'Opening the zip',
  password: 'Checking the password',
  chat: 'Reading the chat report',
  others: 'Reading the other reports',
  counting: 'Counting',
}

export async function analyzeFiles(files: ExportFile[], options: Options = {}): Promise<Analysis> {
  return view(await loadFiles(files), options.timeZone ?? 'UTC')
}

export async function loadFiles(files: ExportFile[], onStep: (step: string) => void = () => {}): Promise<Loaded> {
  const chatFile = files.find((f) => f.name === 'chat_report.json')
  if (!chatFile) throw new ExportProblem(missingChatReport)
  onStep(STEP.chat)
  let chat: unknown
  try {
    chat = JSON.parse(await chatFile.text())
  } catch {
    throw new ExportProblem('The chat report was skipped because chat_report.json is not valid JSON. Extract the export again and choose the new folder.')
  }

  const reports: Reports = { chat_report: chat }
  onStep(STEP.others)
  for (const report of OTHER_REPORTS) {
    const file = files.find((f) => f.name === `${report}.json`)
    if (!file) continue
    try {
      reports[report] = JSON.parse(await file.text())
    } catch (error) {
      if (error instanceof WrongPassword) throw error
      reports[report] = null
    }
  }
  return load(reports)
}

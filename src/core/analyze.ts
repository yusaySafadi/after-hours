import {
  ExportProblem,
  normaliseChat,
  normaliseCoverage,
  REPORTS,
  type ChatModel,
  type ChatTexts,
  type Coverage,
  type OtherReportName,
  type Problem,
  type ReportName,
} from './normalise'
import { conversationRows, type ConversationRow } from './conversations'
import { hourCounts, weekCounts, type Week, type WeekCell } from './heatmap'
import { localise, type Local } from './local'
import { timeline, type Timeline } from './timeline'
import { localTime } from './time'

export { DEFAULT_SORT, rowsInHour, sortRows, spanText, type ConversationRow, type SortDirection, type SortKey } from './conversations'
export { blockCounts, blockName, BLOCKS, type Blocks, hourCounts, legendSteps, PHONE_MAX_WIDTH, rampStep, WEEKDAYS, type LegendStep, type Week, type WeekCell } from './heatmap'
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
  timeline: Timeline
  conversations: ConversationRow[]
  // Per-conversation counts for the chosen week cell, by conversation key. Null when no cell is chosen.
  hourCounts: Record<number, number> | null
  // The cell the counts were computed for, so a late answer is never shown under another cell's name.
  hourCell: WeekCell | null
  coverage: CoverageRow[]
  problems: Problem[]
}

export class WrongPassword extends ExportProblem {}

// The most a single report may hold. Bigger than any real export, small enough that reading it cannot freeze or crash the tab.
export const MAX_REPORT_BYTES = 500 * 1024 * 1024

export const reportTooBig = (limitBytes: number) =>
  `One of the reports in that export is bigger than the ${Math.round(limitBytes / (1024 * 1024))} MB After Hours will open. Check that you chose the export from Grindr and not another folder.`

export type ExportFile = { name: string; size?: number; text(): Promise<string> }
export type Loaded = { model: ChatModel; texts: ChatTexts; others: Coverage[]; problems: Problem[] }
export type Options = { timeZone?: string; cell?: WeekCell | null }
export type Reports = { chat_report?: unknown } & Partial<Record<OtherReportName, unknown>>

const OTHER_REPORTS = REPORTS.filter((r) => r.report !== 'chat_report').map((r) => r.report as OtherReportName)

// Plain data in, plain data out, so it runs the same in tests and in the worker.
export function analyze(reports: Reports, options: Options = {}): Analysis {
  return view(load(reports), options.timeZone ?? 'UTC', options.cell)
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
  return { model: chat.model, texts: chat.texts, others, problems }
}

// A new cell or the same zone again must not convert every message a second time.
let lastLocal: { model: ChatModel; timeZone: string; local: Local } | null = null

function localFor(model: ChatModel, timeZone: string): Local {
  if (lastLocal?.model !== model || lastLocal.timeZone !== timeZone) lastLocal = { model, timeZone, local: localise(model, timeZone) }
  return lastLocal.local
}

export function view({ model, others, problems }: Loaded, timeZone: string, cell: WeekCell | null = null): Analysis {
  const { conversations, totalMessages, unknownTypeCount, firstAt, lastAt } = localFor(model, timeZone)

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
    week: weekCounts(conversations),
    timeline: timeline(conversations, others, timeZone),
    conversations: conversationRows(conversations),
    hourCounts: cell ? hourCounts(conversations, cell) : null,
    hourCell: cell ? { row: cell.row, hour: cell.hour } : null,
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
  return view(await loadFiles(files), options.timeZone ?? 'UTC', options.cell)
}

export async function loadFiles(files: ExportFile[], onStep: (step: string) => void = () => {}, limitBytes = MAX_REPORT_BYTES): Promise<Loaded> {
  const chatFile = files.find((f) => f.name === 'chat_report.json')
  if (!chatFile) throw new ExportProblem(missingChatReport)
  if ((chatFile.size ?? 0) > limitBytes) throw new ExportProblem(reportTooBig(limitBytes))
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
    if ((file.size ?? 0) > limitBytes) {
      reports[report] = null
      continue
    }
    try {
      reports[report] = JSON.parse(await file.text())
    } catch (error) {
      if (error instanceof WrongPassword) throw error
      reports[report] = null
    }
  }
  return load(reports)
}

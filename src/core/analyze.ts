import { ExportProblem, normaliseChat, type ChatModel, type Problem } from './normalise'
import { localTime } from './time'

export { ExportProblem, PROBLEM_TEXT, type Problem } from './normalise'
export { localTime, nightOf, type LocalTime } from './time'

export type Analysis = {
  timeZone: string
  conversationCount: number
  totalMessages: number
  unknownTypeCount: number
  firstAt: number | null
  lastAt: number | null
  firstDate: string | null
  lastDate: string | null
  problems: Problem[]
}

export type ExportFile = { name: string; text(): Promise<string> }
export type Loaded = { model: ChatModel; problems: Problem[] }
export type Options = { timeZone?: string }

const CHAT_REPORT = 'chat_report.json'

// Plain data in, plain data out, so it runs the same in tests and in the worker.
export function analyze(reports: { chat_report?: unknown }, options: Options = {}): Analysis {
  return view(load(reports), options.timeZone ?? 'UTC')
}

export function load(reports: { chat_report?: unknown }): Loaded {
  if (reports.chat_report === undefined) throw new ExportProblem(missingChatReport)
  return normaliseChat(reports.chat_report)
}

export function view({ model, problems }: Loaded, timeZone: string): Analysis {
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

  return {
    timeZone,
    conversationCount: model.conversations.length,
    totalMessages,
    unknownTypeCount,
    firstAt,
    lastAt,
    firstDate: firstAt === null ? null : localTime(firstAt, timeZone).date,
    lastDate: lastAt === null ? null : localTime(lastAt, timeZone).date,
    problems,
  }
}

const missingChatReport =
  'There is no chat report in what you chose. After Hours expects a file named chat_report.json, which sits in the chat_report folder of a Grindr export.'

export async function analyzeFiles(files: ExportFile[], options: Options = {}): Promise<Analysis> {
  return view(await loadFiles(files), options.timeZone ?? 'UTC')
}

export async function loadFiles(files: ExportFile[]): Promise<Loaded> {
  const file = files.find((f) => f.name === CHAT_REPORT)
  if (!file) throw new ExportProblem(missingChatReport)
  let chat: unknown
  try {
    chat = JSON.parse(await file.text())
  } catch {
    throw new ExportProblem('The chat report was skipped because chat_report.json is not valid JSON. Extract the export again and choose the new folder.')
  }
  return load({ chat_report: chat })
}

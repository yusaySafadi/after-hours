import { ExportProblem, normaliseChat, type Problem } from './normalise'

export { ExportProblem, PROBLEM_TEXT, type Problem } from './normalise'

export type Analysis = {
  conversationCount: number
  totalMessages: number
  unknownTypeCount: number
  firstAt: number | null
  lastAt: number | null
  problems: Problem[]
}

export type ExportFile = { name: string; text(): Promise<string> }

const CHAT_REPORT = 'chat_report.json'

// Plain data in, plain data out, so it runs the same in tests and in the worker.
export function analyze(reports: { chat_report?: unknown }): Analysis {
  if (reports.chat_report === undefined) throw new ExportProblem(missingChatReport)
  const { model, problems } = normaliseChat(reports.chat_report)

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

  return { conversationCount: model.conversations.length, totalMessages, unknownTypeCount, firstAt, lastAt, problems }
}

const missingChatReport =
  'There is no chat report in what you chose. After Hours expects a file named chat_report.json, which sits in the chat_report folder of a Grindr export.'

export async function analyzeFiles(files: ExportFile[]): Promise<Analysis> {
  const file = files.find((f) => f.name === CHAT_REPORT)
  if (!file) throw new ExportProblem(missingChatReport)
  let chat: unknown
  try {
    chat = JSON.parse(await file.text())
  } catch {
    throw new ExportProblem('The chat report was skipped because chat_report.json is not valid JSON. Extract the export again and choose the new folder.')
  }
  return analyze({ chat_report: chat })
}

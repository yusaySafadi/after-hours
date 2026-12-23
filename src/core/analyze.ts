export type Analysis = {
  totalMessages: number
  firstAt: number | null
  lastAt: number | null
}

export class ExportProblem extends Error {}

type RawMessage = { time?: unknown; type?: unknown; body?: unknown }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// The one function the worker calls. Plain data in, plain data out, so it runs the same in tests.
export function analyze(reports: { chat_report?: unknown }): Analysis {
  const chat = reports.chat_report
  if (!isRecord(chat) || !Array.isArray(chat.conversations)) {
    throw new ExportProblem("This doesn't look like a Grindr export: there is no chat report with conversations in it.")
  }

  let totalMessages = 0
  let firstAt: number | null = null
  let lastAt: number | null = null

  for (const [index, conversation] of chat.conversations.entries()) {
    const messages: unknown = isRecord(conversation) ? conversation.messages : null
    if (!Array.isArray(messages)) continue
    const seen = new Set<string>()
    for (const message of messages as RawMessage[]) {
      if (!isRecord(message) || typeof message.time !== 'string') continue
      const at = Date.parse(message.time)
      if (Number.isNaN(at)) continue
      const key = `${index}|${at}|${JSON.stringify(message.type ?? null)}|${JSON.stringify(message.body ?? null)}`
      if (seen.has(key)) continue
      seen.add(key)
      totalMessages++
      if (firstAt === null || at < firstAt) firstAt = at
      if (lastAt === null || at > lastAt) lastAt = at
    }
  }

  return { totalMessages, firstAt, lastAt }
}

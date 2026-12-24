import type { ChatModel } from './normalise'
import { localTime, type LocalTime } from './time'

export type LocalMessage = LocalTime & { at: number }

export type Local = {
  conversations: LocalMessage[][]
  totalMessages: number
  unknownTypeCount: number
  firstAt: number | null
  lastAt: number | null
}

// The one place each message is converted to the viewing time zone. Index in `conversations` is the conversation's key.
export function localise(model: ChatModel, timeZone: string): Local {
  let totalMessages = 0
  let unknownTypeCount = 0
  let firstAt: number | null = null
  let lastAt: number | null = null
  const conversations = model.conversations.map(({ messages }) =>
    messages.map(({ at, type }) => {
      totalMessages++
      if (type === null) unknownTypeCount++
      if (firstAt === null || at < firstAt) firstAt = at
      if (lastAt === null || at > lastAt) lastAt = at
      return { at, ...localTime(at, timeZone) }
    }),
  )
  return { conversations, totalMessages, unknownTypeCount, firstAt, lastAt }
}

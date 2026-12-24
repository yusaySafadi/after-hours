export type MessageType = 'Text' | 'Album' | 'Photo or video' | 'Location' | 'Other'

// The only fields that ever leave the importer (ADR 0003). Adding one is a deliberate change here.
export type Message = { at: number; type: MessageType | null }
export type Conversation = { messages: Message[] }
export type ChatModel = { conversations: Conversation[] }

export const MESSAGE_KEYS = ['at', 'type'] as const

export type Problem = { report: 'chat_report'; reason: 'conversations-skipped' | 'messages-skipped' }

export const PROBLEM_TEXT: Record<Problem['reason'], string> = {
  'conversations-skipped': 'Some conversations in the chat report could not be read and were skipped.',
  'messages-skipped': 'Some messages in the chat report had no readable time and were skipped.',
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

export function normaliseChat(chat: unknown): { model: ChatModel; problems: Problem[] } {
  if (!isRecord(chat) || !Array.isArray(chat.conversations)) {
    throw new ExportProblem('The chat report was skipped because it is not shaped like a Grindr chat report. There is no list of conversations in it.')
  }

  const problems = new Set<Problem['reason']>()
  const conversations: Conversation[] = []

  for (const raw of chat.conversations as unknown[]) {
    if (!isRecord(raw) || !Array.isArray(raw.messages)) {
      problems.add('conversations-skipped')
      continue
    }
    const seen = new Set<string>()
    const messages: Message[] = []
    for (const record of raw.messages as unknown[]) {
      if (!isRecord(record) || typeof record.time !== 'string' || Number.isNaN(Date.parse(record.time))) {
        problems.add('messages-skipped')
        continue
      }
      const at = Date.parse(record.time)
      const label = typeof record.type === 'string' ? record.type : null
      // The content is only used to spot a duplicate record, and is dropped with the key.
      const key = `${at}|${JSON.stringify(record.type ?? null)}|${JSON.stringify(record.body ?? null)}`
      if (seen.has(key)) continue
      seen.add(key)
      messages.push({ at, type: label === null ? null : (Object.hasOwn(TYPE_LABELS, label) ? TYPE_LABELS[label] : 'Other') })
    }
    conversations.push({ messages })
  }

  return { model: { conversations }, problems: [...problems].map((reason) => ({ report: 'chat_report', reason })) }
}

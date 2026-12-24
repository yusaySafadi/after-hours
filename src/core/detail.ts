import { localTime } from './time'
import type { ChatModel, MessageType } from './normalise'

export const CATEGORIES = ['Text', 'Albums', 'Photos and video', 'Location', 'Other'] as const
export type Category = (typeof CATEGORIES)[number]

const CATEGORY_OF: Record<MessageType, Category> = {
  Text: 'Text',
  Album: 'Albums',
  'Photo or video': 'Photos and video',
  Location: 'Location',
  Other: 'Other',
}

export type DetailMessage = { at: number; date: string; time: string; category: Category }

export type ConversationDetail = {
  key: number
  size: number
  spanMs: number
  // Null when the conversation has a single message, so there is no gap to measure.
  longestGapMs: number | null
  categories: { category: Category; count: number }[]
  messages: DetailMessage[]
}

const two = (n: number) => String(n).padStart(2, '0')

// Computed on request for one conversation, so the main thread never holds message types for all of them.
export function conversationDetail(model: ChatModel, key: number, timeZone: string): ConversationDetail | null {
  const source = model.conversations[key]
  if (!source || source.messages.length === 0) return null

  const sorted = [...source.messages].sort((a, b) => a.at - b.at)
  const counts = new Map<Category, number>()
  let longestGapMs: number | null = null
  const messages = sorted.map(({ at, type }, i) => {
    const category = type === null ? 'Other' : CATEGORY_OF[type]
    counts.set(category, (counts.get(category) ?? 0) + 1)
    if (i > 0) longestGapMs = Math.max(longestGapMs ?? 0, at - sorted[i - 1].at)
    const { date, hour, minute } = localTime(at, timeZone)
    return { at, date, time: `${two(hour)}:${two(minute)}`, category }
  })

  return {
    key,
    size: messages.length,
    spanMs: sorted[sorted.length - 1].at - sorted[0].at,
    longestGapMs,
    categories: CATEGORIES.filter((category) => counts.has(category)).map((category) => ({ category, count: counts.get(category)! })),
    messages,
  }
}

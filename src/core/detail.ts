import { localTime, utcOffsetMinutes } from './time'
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
  // Positions in `messages` of the two messages the gap lies between, the earlier one winning a tie.
  longestGapAt: [number, number] | null
  // Minutes east of UTC at the first and last message and at both ends of the gap, so a formula can show an hour that the clocks repeat or skip.
  offsets: { first: number; last: number; gap: [number, number] | null }
  categories: { category: Category; count: number }[]
  // True when the first message is on the local calendar day the chat report's coverage starts, so earlier messages may exist outside the export.
  mayHaveStartedEarlier: boolean
  // Worked out once here so the screen does not rescan every message each time more of them are drawn.
  spansDays: boolean
  messages: DetailMessage[]
}

const two = (n: number) => String(n).padStart(2, '0')

// Dates are already local to the viewing zone, so a day starts wherever the date text changes.
export const startsDay = (messages: { date: string }[], index: number) => index === 0 || messages[index - 1].date !== messages[index].date

// Every date is checked, not only the ends: a clock that goes back at midnight can bring the first date back after a change.
export const spansDays = (messages: { date: string }[]) => messages.some((message) => message.date !== messages[0].date)

// Computed on request for one conversation, so the main thread never holds message types for all of them.
export function conversationDetail(model: ChatModel, key: number, timeZone: string): ConversationDetail | null {
  const source = model.conversations[key]
  if (!source || source.messages.length === 0) return null

  const sorted = [...source.messages].sort((a, b) => a.at - b.at)
  const counts = new Map<Category, number>()
  let longestGapMs: number | null = null
  let longestGapAt: [number, number] | null = null
  const messages = sorted.map(({ at, type }, i) => {
    const category = type === null ? 'Other' : CATEGORY_OF[type]
    counts.set(category, (counts.get(category) ?? 0) + 1)
    if (i > 0 && (longestGapMs === null || at - sorted[i - 1].at > longestGapMs)) {
      longestGapMs = at - sorted[i - 1].at
      longestGapAt = [i - 1, i]
    }
    const { date, hour, minute } = localTime(at, timeZone)
    return { at, date, time: `${two(hour)}:${two(minute)}`, category }
  })

  let coverageStart = sorted[0].at
  for (const { messages: others } of model.conversations) for (const { at } of others) if (at < coverageStart) coverageStart = at

  return {
    key,
    size: messages.length,
    mayHaveStartedEarlier: messages[0].date === localTime(coverageStart, timeZone).date,
    spansDays: spansDays(messages),
    spanMs: sorted[sorted.length - 1].at - sorted[0].at,
    longestGapMs,
    longestGapAt,
    offsets: {
      first: utcOffsetMinutes(sorted[0].at, timeZone),
      last: utcOffsetMinutes(sorted[sorted.length - 1].at, timeZone),
      gap: longestGapAt && [utcOffsetMinutes(sorted[longestGapAt[0]].at, timeZone), utcOffsetMinutes(sorted[longestGapAt[1]].at, timeZone)],
    },
    categories: CATEGORIES.filter((category) => counts.has(category)).map((category) => ({ category, count: counts.get(category)! })),
    messages,
  }
}

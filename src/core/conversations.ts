import type { LocalMessage } from './local'

// No name, no number, no other label: a row is told apart only by its start and size (ADR 0002).
export type ConversationRow = {
  key: number
  startAt: number
  startDate: string
  startTime: string
  size: number
  spanMs: number
  inHour?: number
}

export type SortKey = 'size' | 'span' | 'start' | 'hour'
export type SortDirection = 'asc' | 'desc'

export const DEFAULT_SORT: { key: SortKey; direction: SortDirection } = { key: 'start', direction: 'desc' }

const two = (n: number) => String(n).padStart(2, '0')

export function conversationRows(conversations: LocalMessage[][]): ConversationRow[] {
  const rows: ConversationRow[] = []
  conversations.forEach((messages, key) => {
    if (messages.length === 0) return
    let first = messages[0]
    let last = first.at
    for (const message of messages) {
      if (message.at < first.at) first = message
      if (message.at > last) last = message.at
    }
    rows.push({ key, startAt: first.at, startDate: first.date, startTime: `${two(first.hour)}:${two(first.minute)}`, size: messages.length, spanMs: last - first.at })
  })
  return rows
}

// Only the conversations with a message in the hour, each with its count there.
export function rowsInHour(rows: ConversationRow[], counts: Record<number, number>): ConversationRow[] {
  return rows.filter((row) => counts[row.key] > 0).map((row) => ({ ...row, inHour: counts[row.key] }))
}

const VALUE: Record<SortKey, (row: ConversationRow) => number> = {
  hour: (row) => row.inHour ?? 0,
  size: (row) => row.size,
  span: (row) => row.spanMs,
  start: (row) => row.startAt,
}

// Ties fall back to the start, then to the key, both in the direction of the sort, so reversing the sort reverses the whole order.
export function sortRows(rows: ConversationRow[], key: SortKey, direction: SortDirection): ConversationRow[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => sign * (VALUE[key](a) - VALUE[key](b) || a.startAt - b.startAt || a.key - b.key))
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function spanText(ms: number): string {
  if (ms < MINUTE) return 'Under a minute'
  const days = Math.floor(ms / DAY)
  const hours = Math.floor((ms % DAY) / HOUR)
  const minutes = Math.floor((ms % HOUR) / MINUTE)
  if (days > 0) return `${days} ${days === 1 ? 'day' : 'days'} ${hours} h`
  if (hours > 0) return `${hours} h ${minutes} min`
  return `${minutes} min`
}

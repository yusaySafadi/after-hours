import type { ChatModel } from './normalise'
import { localTime } from './time'

// No name, no number, no other label: a row is told apart only by its start and size (ADR 0002).
export type ConversationRow = {
  key: number
  startAt: number
  startDate: string
  startTime: string
  size: number
  spanMs: number
}

export type SortKey = 'size' | 'span' | 'start'
export type SortDirection = 'asc' | 'desc'

export const DEFAULT_SORT: { key: SortKey; direction: SortDirection } = { key: 'start', direction: 'desc' }

const two = (n: number) => String(n).padStart(2, '0')

export function conversationRows(model: ChatModel, timeZone: string): ConversationRow[] {
  const rows: ConversationRow[] = []
  model.conversations.forEach(({ messages }, key) => {
    if (messages.length === 0) return
    let first = messages[0].at
    let last = first
    for (const { at } of messages) {
      if (at < first) first = at
      if (at > last) last = at
    }
    const local = localTime(first, timeZone)
    rows.push({ key, startAt: first, startDate: local.date, startTime: `${two(local.hour)}:${two(local.minute)}`, size: messages.length, spanMs: last - first })
  })
  return rows
}

const VALUE: Record<SortKey, (row: ConversationRow) => number> = {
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

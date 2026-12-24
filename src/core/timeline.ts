import type { ChatModel, Coverage } from './normalise'
import { localTime } from './time'

export type TimelineState = 'full' | 'partial' | 'outside'
export type TimelineMonth = { month: string; count: number; state: TimelineState }

const EARLIEST_YEAR = 2009

function monthOf(date: string) {
  return date.slice(0, 7)
}

function nextMonth(month: string) {
  const [year, number] = month.split('-').map(Number)
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`
}

function lastDayOf(month: string) {
  const [year, number] = month.split('-').map(Number)
  return `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, '0')}`
}

// Calendar months in the viewing time zone. The chat report's coverage decides which months hold data;
// the drawn span also reaches across the other reports, so months only they cover show as outside.
export function timeline(model: ChatModel, others: Coverage[], timeZone: string): TimelineMonth[] {
  const counts = new Map<string, number>()
  let first: string | null = null
  let last: string | null = null
  let latestAt = -Infinity
  for (const { messages } of model.conversations) {
    for (const { at } of messages) {
      if (at > latestAt) latestAt = at
      const date = localTime(at, timeZone).date
      counts.set(monthOf(date), (counts.get(monthOf(date)) ?? 0) + 1)
      if (first === null || date < first) first = date
      if (last === null || date > last) last = date
    }
  }
  if (first === null || last === null) return []

  let from = monthOf(first)
  let to = monthOf(last)
  const earliestPlausible = Date.UTC(EARLIEST_YEAR, 0, 1)
  const latest = new Date(latestAt)
  latest.setUTCFullYear(latest.getUTCFullYear() + 1)
  const latestPlausible = latest.getTime()
  for (const { state, first: start, last: end } of others) {
    if (state !== 'read' || start === null || end === null) continue
    if (start >= earliestPlausible && start <= latestPlausible) {
      const a = monthOf(localTime(start, timeZone).date)
      if (a < from) from = a
    }
    if (end >= earliestPlausible && end <= latestPlausible) {
      const b = monthOf(localTime(end, timeZone).date)
      if (b > to) to = b
    }
  }

  const months: TimelineMonth[] = []
  for (let month = from; month <= to; month = nextMonth(month)) {
    let state: TimelineState = 'full'
    if (lastDayOf(month) < first || `${month}-01` > last) state = 'outside'
    else if (`${month}-01` < first || lastDayOf(month) > last) state = 'partial'
    months.push({ month, count: counts.get(month) ?? 0, state })
  }
  return months
}

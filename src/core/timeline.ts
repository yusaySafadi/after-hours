import type { LocalMessage } from './local'
import type { Coverage } from './normalise'
import { localTime } from './time'

export type TimelineState = 'full' | 'partial' | 'outside'
export type TimelinePeriod = { start: string; count: number; state: TimelineState }
export type Zoom = 'day' | 'week' | 'month'
export type Timeline = Record<Zoom, TimelinePeriod[]>

const EARLIEST_YEAR = 2009
const DAY_MS = 86_400_000

function dayNumber(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

function dateOf(dayNum: number) {
  return new Date(dayNum * DAY_MS).toISOString().slice(0, 10)
}

export function addDays(date: string, days: number) {
  return dateOf(dayNumber(date) + days)
}

// Weeks run Monday to Sunday. 1970-01-01 was a Thursday, so day number 4 is the first Monday.
export function mondayOf(date: string) {
  const n = dayNumber(date)
  return dateOf(n - ((n + 3) % 7))
}

function nextMonthStart(start: string) {
  const [year, month] = start.split('-').map(Number)
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`
}

const periods = {
  day: { startOf: (date: string) => date, endOf: (start: string) => start, next: (start: string) => dateOf(dayNumber(start) + 1) },
  week: { startOf: mondayOf, endOf: (start: string) => dateOf(dayNumber(start) + 6), next: (start: string) => dateOf(dayNumber(start) + 7) },
  month: {
    startOf: (date: string) => `${date.slice(0, 7)}-01`,
    endOf: (start: string) => dateOf(dayNumber(nextMonthStart(start)) - 1),
    next: nextMonthStart,
  },
}

// Calendar periods in the viewing time zone. The chat report's coverage decides which periods hold data;
// the drawn span also reaches across the other reports, so periods only they cover show as outside.
// A period is partial when coverage starts or ends inside it, which a single day never does.
export function timeline(conversations: LocalMessage[][], others: Coverage[], timeZone: string): Timeline {
  const perDay = new Map<string, number>()
  let first: string | null = null
  let last: string | null = null
  let latestAt = -Infinity
  for (const messages of conversations) {
    for (const { at, date } of messages) {
      if (at > latestAt) latestAt = at
      perDay.set(date, (perDay.get(date) ?? 0) + 1)
      if (first === null || date < first) first = date
      if (last === null || date > last) last = date
    }
  }
  if (first === null || last === null) return { day: [], week: [], month: [] }

  let from = first
  let to = last
  const earliestPlausible = Date.UTC(EARLIEST_YEAR, 0, 1)
  const latest = new Date(latestAt)
  latest.setUTCFullYear(latest.getUTCFullYear() + 1)
  const latestPlausible = latest.getTime()
  for (const { state, first: start, last: end } of others) {
    if (state !== 'read' || start === null || end === null) continue
    if (start >= earliestPlausible && start <= latestPlausible) {
      const a = localTime(start, timeZone).date
      if (a < from) from = a
    }
    if (end >= earliestPlausible && end <= latestPlausible) {
      const b = localTime(end, timeZone).date
      if (b > to) to = b
    }
  }

  const build = (zoom: Zoom) => {
    const { startOf, endOf, next } = periods[zoom]
    const counts = new Map<string, number>()
    for (const [date, count] of perDay) counts.set(startOf(date), (counts.get(startOf(date)) ?? 0) + count)
    const result: TimelinePeriod[] = []
    for (let start = startOf(from); start <= to; start = next(start)) {
      const end = endOf(start)
      let state: TimelineState = 'full'
      if (end < first! || start > last!) state = 'outside'
      else if (start < first! || end > last!) state = 'partial'
      result.push({ start, count: counts.get(start) ?? 0, state })
    }
    return result
  }
  return { day: build('day'), week: build('week'), month: build('month') }
}

import { formatCount } from './copy'
import type { ConversationRow } from './conversations'
import { WEEKDAYS, type Week, type WeekCell } from './heatmap'
import type { TimelinePeriod, Zoom } from './timeline'

export type MethodId = 'busiest-hour' | 'busiest-period' | 'list-summary' | 'detail-span'

export type Insight = {
  id: string
  headline: string
  supportingText?: string
  methodId: MethodId
}

// Product decisions about when a sentence is worth showing, not statistics. methods.ts states each one from here.
export const MIN_HEATMAP_MESSAGES = 20
export const MIN_PEAK_MESSAGES = 3
export const MIN_COMPLETE_PERIODS = 2
export const MIN_CONVERSATIONS = 10
// The lower median is called "half" until the conversations at or under it pass this share.
export const MEDIAN_HALF_LIMIT_PERCENT = 60

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const plural = (count: number, one: string, many = `${one}s`) => `${formatCount(count)} ${count === 1 ? one : many}`
const hourText = (hour: number) => `${String(hour).padStart(2, '0')}:00`
const messages = (count: number) => plural(count, 'message')

export function busiestCells({ cells, max }: Week): WeekCell[] {
  let total = 0
  for (const row of cells) for (const count of row) total += count
  if (total < MIN_HEATMAP_MESSAGES || max < MIN_PEAK_MESSAGES) return []
  const peaks: WeekCell[] = []
  cells.forEach((counts, row) => counts.forEach((count, hour) => count === max && peaks.push({ row, hour })))
  return peaks
}

const between = ({ hour }: WeekCell) => `between ${hourText(hour)} and ${hour === 23 ? 'midnight' : hourText(hour + 1)}`

export function weekInsight(week: Week): Insight | null {
  const peaks = busiestCells(week)
  const base = { id: 'heatmap-busiest-hour', methodId: 'busiest-hour' } as const
  if (peaks.length === 0) return null
  if (peaks.length === 1) {
    const [{ row, hour }] = peaks
    return {
      ...base,
      headline: `You sent the most messages on ${WEEKDAYS[row]}s ${between(peaks[0])}.`,
      supportingText: `${messages(week.max)} across ${plural(week.spread[row][hour], 'conversation')}.`,
    }
  }
  if (peaks.length === 2) {
    const [a, b] = peaks.map((cell) => `${WEEKDAYS[cell.row]}s ${between(cell)}`)
    return { ...base, headline: `Your busiest hours were ${a} and ${b}, each with ${messages(week.max)}.` }
  }
  return { ...base, headline: `Your busiest hours each had ${messages(week.max)}.` }
}

// Only whole periods compete. A partial or outside period may be taller, and still never wins or glows.
function complete(periods: TimelinePeriod[]) {
  const eligible = periods.filter((p) => p.state === 'full')
  const max = Math.max(0, ...eligible.map((p) => p.count))
  if (eligible.length < MIN_COMPLETE_PERIODS || max <= 0) return null
  return { max, peaks: eligible.filter((p) => p.count === max) }
}

export function busiestPeriods(periods: TimelinePeriod[]): string[] {
  return complete(periods)?.peaks.map((p) => p.start) ?? []
}

// `name` turns a period start into words that can begin a sentence, such as "April 2023".
export function timelineInsight(periods: TimelinePeriod[], zoom: Zoom, name: (start: string) => string): Insight | null {
  const found = complete(periods)
  if (!found) return null
  const { max, peaks } = found
  const base = { id: 'timeline-busiest-period', methodId: 'busiest-period' } as const
  if (peaks.length === 1) return { ...base, headline: `${name(peaks[0].start)} was your busiest complete ${zoom}, with ${messages(max)}.` }
  if (peaks.length === 2) return { ...base, headline: `${name(peaks[0].start)} and ${name(peaks[1].start)} were your busiest complete ${zoom}s, each with ${messages(max)}.` }
  return { ...base, headline: `${peaks.length} complete ${zoom}s shared your highest count of ${messages(max)}.` }
}

const share = (count: number, total: number) => (count === total ? null : Math.min(99, Math.round((count * 100) / total)))

export function listInsight(rows: ConversationRow[]): Insight | null {
  const total = rows.length
  if (total < MIN_CONVERSATIONS) return null
  const base = { methodId: 'list-summary' } as const
  const sizes = rows.map((row) => row.size).sort((a, b) => a - b)
  const ones = sizes.filter((size) => size === 1).length
  if (ones * 2 >= total) {
    const percent = share(ones, total)
    return { ...base, id: 'list-single-share', headline: `You sent one message in ${percent === null ? 'every one' : `${percent}%`} of your conversations.` }
  }
  const median = sizes[Math.ceil(total / 2) - 1]
  const atOrUnder = sizes.filter((size) => size <= median).length
  const id = 'list-median'
  if (atOrUnder * 100 <= MEDIAN_HALF_LIMIT_PERCENT * total) return { ...base, id, headline: `In half your conversations, you sent ${messages(median)} or fewer.` }
  const percent = share(atOrUnder, total)
  return {
    ...base,
    id,
    headline: percent === null ? `In every conversation, you sent ${messages(median)} or fewer.` : `In ${percent}% of your conversations, you sent ${messages(median)} or fewer.`,
  }
}

// For the rows of one weekday and hour: the messages sent in that hour only, never the full conversation sizes.
export function scopedListInsight(rows: ConversationRow[]): Insight | null {
  if (rows.length === 0) return null
  const sent = rows.reduce((sum, row) => sum + (row.inHour ?? 0), 0)
  return {
    id: 'list-in-hour',
    headline: `You sent ${messages(sent)} across ${plural(rows.length, 'conversation')} during this hour.`,
    methodId: 'list-summary',
  }
}

export function durationText(ms: number): string {
  const days = Math.floor(ms / DAY)
  const hours = Math.floor((ms % DAY) / HOUR)
  const minutes = Math.floor((ms % HOUR) / MINUTE)
  const [big, small] = days > 0 ? [plural(days, 'day'), hours] : hours > 0 ? [plural(hours, 'hour'), minutes] : [plural(minutes, 'minute'), 0]
  if (small === 0) return big
  return `${big} and ${plural(small, days > 0 ? 'hour' : 'minute')}`
}

// The span is the time between the first and last recorded message, which says nothing about how long anyone was messaging.
export function detailInsight({ size, spanMs }: { size: number; spanMs: number }): Insight | null {
  const base = { id: 'detail-span', methodId: 'detail-span' } as const
  if (size < 1) return null
  if (size === 1) return { ...base, headline: 'You sent one message in this conversation.' }
  if (spanMs === 0) return { ...base, headline: `${formatCount(size)} messages share the same recorded time.` }
  if (spanMs < MINUTE) return { ...base, headline: `You sent ${formatCount(size)} messages in under a minute.` }
  return { ...base, headline: `You sent ${formatCount(size)} messages over ${durationText(spanMs)}.` }
}

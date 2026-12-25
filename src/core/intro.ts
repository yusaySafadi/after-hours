import type { Analysis } from './analyze'
import { WEEKDAYS } from './heatmap'
import { isNightHour } from './time'

export type IntroFacts = {
  firstDate: string
  lastDate: string
  messages: number
  conversations: number
  nightPercent: number
  night: number
  weekTotal: number
  busiestDay: (typeof WEEKDAYS)[number]
  first: { date: string; time: string }
  longest: { size: number; spanMs: number }
}

// Null when there is nothing to show, so an empty export goes straight to the Explorer.
export function introFacts(result: Analysis): IntroFacts | null {
  const { firstDate, lastDate, conversations, week } = result
  if (result.totalMessages === 0 || firstDate === null || lastDate === null || conversations.length === 0) return null

  let night = 0
  let total = 0
  let busiest = 0
  let busiestCount = -1
  week.cells.forEach((hours, row) => {
    const day = hours.reduce((sum, count) => sum + count, 0)
    total += day
    night += hours.reduce((sum, count, hour) => sum + (isNightHour(hour) ? count : 0), 0)
    if (day > busiestCount) {
      busiest = row
      busiestCount = day
    }
  })

  const earliest = conversations.reduce((a, b) => (b.startAt < a.startAt ? b : a))
  const biggest = conversations.reduce((a, b) => (b.size > a.size || (b.size === a.size && b.spanMs > a.spanMs) ? b : a))

  return {
    firstDate,
    lastDate,
    messages: result.totalMessages,
    conversations: conversations.length,
    nightPercent: Math.round((night / total) * 100),
    night,
    weekTotal: total,
    busiestDay: WEEKDAYS[busiest],
    first: { date: earliest.startDate, time: earliest.startTime },
    longest: { size: biggest.size, spanMs: biggest.spanMs },
  }
}

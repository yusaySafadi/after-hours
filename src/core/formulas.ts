// The sum behind a number, written with the person's own values. Each text takes the same figures the page shows, so the two cannot differ.
import { dayText } from '../dates'
import { spanText } from './conversations'
import { DUPLICATE_RULE, formatCount, messageCountText, NIGHT_SPAN } from './copy'
import type { ConversationDetail } from './detail'
import { busiestCells } from './insights'
import { WEEKDAYS, type Week } from './heatmap'

const conversationsText = (count: number) => `${formatCount(count)} ${count === 1 ? 'conversation' : 'conversations'}`

export const totalFormula = (total: number, conversations: number) =>
  `${messageCountText(total)} = the messages in your ${conversationsText(conversations)} added up. ${DUPLICATE_RULE}`

export const nightFormula = (night: number, total: number, percent: number) => `${formatCount(night)} of ${formatCount(total)} messages sent at night (${NIGHT_SPAN}) = ${percent}%`

const hourText = (hour: number) => `${String(hour).padStart(2, '0')}:00`
const hourRange = (hour: number) => `${hourText(hour)} to ${hour === 23 ? 'midnight' : hourText(hour + 1)}`

export function busiestHourFormula(week: Week): string | null {
  const peaks = busiestCells(week)
  if (peaks.length === 0) return null
  const count = messageCountText(week.max)
  if (peaks.length === 1) {
    const [{ row, hour }] = peaks
    return `${WEEKDAYS[row]}s ${hourRange(hour)} hold ${count}, added up over every ${WEEKDAYS[row]} in your export. No other hour of the week has more.`
  }
  const names = peaks.map(({ row, hour }) => `${WEEKDAYS[row]}s ${hourRange(hour)}`).join(', ')
  return `Each of these hours holds ${count}, added up over every such weekday in your export: ${names}. No other hour has more.`
}

const when = (message: { date: string; time: string }) => `${dayText(message.date)}, ${message.time}`

export const firstMessageFormula = ({ messages, size }: ConversationDetail) => `The earliest of the ${messageCountText(size)} you sent in this conversation: ${when(messages[0])}.`

export const sizeFormula = ({ size }: ConversationDetail) => `You sent ${messageCountText(size)} in this conversation. ${DUPLICATE_RULE}`

// The offset is shown because the clocks can repeat or skip an hour, so two equal times may not be the same moment.
function offsetText(minutes: number) {
  const hours = Math.floor(Math.abs(minutes) / 60)
  const rest = Math.abs(minutes) % 60
  return `UTC${minutes < 0 ? '-' : '+'}${hours}${rest === 0 ? '' : `:${String(rest).padStart(2, '0')}`}`
}

const whenAt = (message: { date: string; time: string }, offset: number) => `${when(message)} (${offsetText(offset)})`

export const SECONDS_NOTE = 'The times are shown to the minute, and the sum uses the exact times, rounded down.'

const inSum = (ms: number) => spanText(ms).replace(/^Under/, 'under')

export function spanFormula({ messages, size, spanMs, offsets }: ConversationDetail) {
  if (size === 1) return 'With one message, the first and last message are the same, so the span is under a minute.'
  return `Last message minus first message: ${whenAt(messages[messages.length - 1], offsets.last)} minus ${whenAt(messages[0], offsets.first)} = ${inSum(spanMs)}. ${SECONDS_NOTE}`
}

export function gapFormula({ messages, longestGapAt, longestGapMs, offsets }: ConversationDetail) {
  if (!longestGapAt || !offsets.gap || longestGapMs === null) return 'With one message there is no gap to measure.'
  const [from, to] = longestGapAt
  return `The longest wait between two messages in a row: from ${whenAt(messages[from], offsets.gap[0])} to ${whenAt(messages[to], offsets.gap[1])} = ${inSum(longestGapMs)}. ${SECONDS_NOTE}`
}

export const introFirstFormula = (conversations: number, date: string, time: string) => `The earliest first message of your ${conversationsText(conversations)}: ${date}, ${time}.`

export const introLongestFormula = (size: number, conversations: number) =>
  `The most messages in any of your ${conversationsText(conversations)}: ${formatCount(size)}. If two tie, the one with the longer span wins.`

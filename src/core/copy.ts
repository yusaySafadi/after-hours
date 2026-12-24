// First draft of the coverage wording, to be rewritten by the owner. Everything the person reads about coverage lives here.
import { BLOCK_HOURS } from './heatmap'
import { NIGHT_ENDS, NIGHT_STARTS } from './time'

export const COVERAGE_TITLE = 'What your export covers'

export const COVERAGE_STATE_TEXT = {
  empty: 'Empty. This report holds nothing.',
  missing: 'Not in this export.',
  unreadable: 'Could not be read.',
} as const

export function coverageDates(first: string, last: string) {
  return first === last ? `Only ${first}` : `${first} to ${last}`
}

export function historyStartsText(date: string) {
  return `Chat history starts on ${date}. Anything before that day is not in this export, so it is unknown, not empty.`
}

const hourOfDay = (hour: number) => `${String(hour).padStart(2, '0')}:00`

export const NIGHT_SPAN = `${hourOfDay(NIGHT_STARTS)} to ${hourOfDay(NIGHT_ENDS)}`
export const DUPLICATE_RULE = 'A duplicate record counts once.'

export const PANEL_TITLE ="What this export can't tell you"

export const PANEL_ITEMS = [
  'It only holds the messages you sent. Messages other people sent to you are not in it.',
  'So it cannot show reply rates, how fast anyone answered, who started a conversation or who wrote more.',
  'A conversation has no name and no link to the other person, so it cannot say who anyone was or whether two conversations were with the same person.',
  'Each report covers its own span of time. Dates outside that span are unknown, not quiet.',
]

export const WEEK_TITLE = 'Your week'

export const WEEK_INTRO = 'How many messages you sent in each hour of the week.'

export const WEEK_INTRO_BLOCKS = `How many messages you sent in each ${BLOCK_HOURS}-hour block of the week.`

export const WEEK_BLOCKS_LABEL = `Messages by weekday and ${BLOCK_HOURS}-hour block`

export const WEEK_PICK = 'Choose an hour to see which conversations have messages in it. Use the arrow keys to move and Enter to choose.'

export function weekNote(timeZone: string) {
  return `Hours are in ${timeZone.replaceAll('_', ' ')}. Each row is one calendar day, midnight to midnight.`
}

export const formatCount = (count: number) => count.toLocaleString('en-GB')

export const WEEK_TO_TABLE = 'Show as a table'
export const WEEK_TO_HEATMAP = 'Show as a heatmap'
export const WEEK_NONE = 'No messages'

export const BUSIEST_HOUR = 'busiest hour'

export function weekCellLabel(weekday: string, hour: number, count: number, busiest = false) {
  return `${weekday} ${String(hour).padStart(2, '0')}:00, ${count === 1 ? '1 message' : `${formatCount(count)} messages`}${busiest ? `, ${BUSIEST_HOUR}` : ''}`
}

export const weekBlockLabel = (weekday: string, block: string, count: number) => `${weekday} ${block}, ${count === 1 ? '1 message' : `${formatCount(count)} messages`}`

export const weekCellName = (weekday: string, hour: number) => `${weekday} ${String(hour).padStart(2, '0')}:00`

export function legendRange(from: number, to: number) {
  return from === to ? formatCount(from) : `${formatCount(from)} to ${formatCount(to)}`
}

export const TIMELINE_UNIT = {
  month: { title: 'Your months', noun: 'month', scroll: 'Scrollable month view', column: 'Month', caption: 'Messages sent in each month' },
  week: { title: 'Your weeks', noun: 'week', scroll: 'Scrollable weekly view', column: 'Week starting', caption: 'Messages sent in each week' },
  day: { title: 'Your days', noun: 'day', scroll: 'Scrollable daily view', column: 'Day', caption: 'Messages sent on each day' },
} as const

export const TIMELINE_ZOOM_LABEL = 'Zoom the timeline'
export const TIMELINE_ZOOM_TEXT = { day: 'Days', week: 'Weeks', month: 'Months' } as const

export function timelineNote(zoom: 'day' | 'week' | 'month') {
  const unit = zoom === 'month' ? 'calendar month' : zoom
  const base = `Messages you sent in each ${unit}, in the time zone you chose. Hatched ${TIMELINE_UNIT[zoom].noun}s are outside the chat report, so they are unknown, not empty.`
  if (zoom === 'day') return base
  const partial = zoom === 'week' ? 'A partial week starts on a Monday and is only covered for part of it.' : 'A partial month is only covered for part of it.'
  return `${base} ${partial}`
}

export const timelineLine = (zoom: 'day' | 'week' | 'month') => `Messages you sent in each ${TIMELINE_UNIT[zoom].noun}.`

export const TIMELINE_TO_CHART ='Show as a chart'
export const TIMELINE_TO_TABLE = 'Show as a table'

export function timelineStateText(zoom: 'day' | 'week' | 'month', state: 'full' | 'partial' | 'outside') {
  if (state === 'outside') return 'outside the chat report, unknown'
  if (state === 'partial') return `partial ${zoom}`
  return zoom === 'day' ? 'in the export' : `whole ${zoom} in the export`
}

export function timelineCountText(count: number) {
  return `${formatCount(count)} ${count === 1 ? 'message' : 'messages'}`
}

export const CONVERSATIONS_TITLE = 'Your conversations'
export const SIZE_CAPTION = 'Messages you sent'
export const SPAN_CAPTION = 'From first to last message'
export const START_CAPTION = 'First message'
export const HOUR_TITLE = 'In that hour'
export const HOUR_CAPTION = 'Messages you sent in that hour'
export const SHOW_ALL = 'Show all conversations'

export function hourFilterText(name: string, count: number) {
  return `${formatCount(count)} ${count === 1 ? 'conversation has' : 'conversations have'} messages in ${name}.`
}

export const hourNone = (name: string) => `No conversation has messages in ${name}.`

export const DETAIL_PLACEHOLDER = 'Choose a conversation to see how it unfolded.'
export const DETAIL_LOADING = 'Reading the conversation.'
export const DETAIL_CLOSE = 'Close conversation'
export const DETAIL_BACK = 'Back to your conversations'
export const DETAIL_FACTS_TITLE = 'Facts'
export const DETAIL_TIMELINE_TITLE = 'Your messages in order'
export const SIZE_FACT = 'Conversation size'
export const SPAN_FACT = 'Conversation span'
export const GAP_FACT = 'Longest quiet gap'
export const CATEGORIES_FACT = 'Message categories'
export const FIRST_MESSAGE_FACT = 'First message'
export const FIRST_MESSAGE_METHOD = 'The earliest message you sent in this conversation within the chat report.'
export const FIRST_MESSAGE_CAVEAT = 'It may have been a reply, and the conversation may have started before this export begins.'
export const STARTED_EARLIER = 'May have started earlier: this is on the first day the chat report reaches, and anything before it is not in the export.'
export const NO_GAP = 'None, there is only one message'

export const messageCountText = (count: number) => `${formatCount(count)} ${count === 1 ? 'message' : 'messages'}`
export const NO_CONVERSATIONS = 'There are no conversations in this export.'

export const SHOW_TEXT = 'Show text'
export const SHOW_TEXT_NOTE =
  'Off each time you open a conversation. Anything that looks like a phone number, email address, link or @handle stays hidden even when text is shown. This is a best guess, so a number written out in words is not caught.'
export const TEXT_LOADING = 'Reading the text.'
export const NO_TEXT = 'No text to show in this conversation.'
export const textCutText = (preview: number, length: number) =>
  `This message is ${formatCount(length)} characters long. The preview stops after ${formatCount(preview)} characters, counted after contact details are hidden.`

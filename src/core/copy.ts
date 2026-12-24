// First draft of the coverage wording, to be rewritten by the owner. Everything the person reads about coverage lives here.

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

export const PANEL_TITLE = "What this export can't tell you"

export const PANEL_ITEMS = [
  'It only holds the messages you sent. Messages other people sent to you are not in it.',
  'So it cannot show reply rates, how fast anyone answered, who started a conversation or who wrote more.',
  'A conversation has no name and no link to the other person, so it cannot say who anyone was or whether two conversations were with the same person.',
  'Each report covers its own span of time. Dates outside that span are unknown, not quiet.',
]

export const WEEK_TITLE = 'Your week'

export const WEEK_INTRO = 'How many messages you sent in each hour of the week.'

export const WEEK_PICK = 'Choose an hour to see which conversations have messages in it. Use the arrow keys to move and Enter to choose.'

export function weekNote(timeZone: string) {
  return `Hours are in ${timeZone.replaceAll('_', ' ')}. Each row is one calendar day, midnight to midnight.`
}

export const formatCount = (count: number) => count.toLocaleString('en-GB')

export const WEEK_TO_TABLE = 'Show as a table'
export const WEEK_TO_HEATMAP = 'Show as a heatmap'
export const WEEK_NONE = 'No messages'

export function weekCellLabel(weekday: string, hour: number, count: number) {
  return `${weekday} ${String(hour).padStart(2, '0')}:00, ${count === 1 ? '1 message' : `${formatCount(count)} messages`}`
}

export const weekCellName = (weekday: string, hour: number) => `${weekday} ${String(hour).padStart(2, '0')}:00`

export function legendRange(from: number, to: number) {
  return from === to ? formatCount(from) : `${formatCount(from)} to ${formatCount(to)}`
}

export const TIMELINE_TITLE = 'Your months'

export const TIMELINE_NOTE =
  'Messages you sent in each calendar month, in the time zone you chose. Hatched months are outside the chat report, so they are unknown, not empty. A partial month is only covered for part of it.'

export const TIMELINE_TO_CHART = 'Show as a chart'
export const TIMELINE_TO_TABLE = 'Show as a table'

export const TIMELINE_STATE_TEXT = {
  full: 'whole month in the export',
  partial: 'partial month',
  outside: 'outside the chat report, unknown',
} as const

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
export const DETAIL_FACTS_TITLE = 'Facts'
export const DETAIL_TIMELINE_TITLE = 'Your messages in order'
export const SIZE_FACT = 'Conversation size'
export const SPAN_FACT = 'Conversation span'
export const GAP_FACT = 'Longest quiet gap'
export const CATEGORIES_FACT = 'Message categories'
export const NO_GAP = 'None, there is only one message'

export const messageCountText = (count: number) => `${formatCount(count)} ${count === 1 ? 'message' : 'messages'}`
export const NO_CONVERSATIONS = 'There are no conversations in this export.'

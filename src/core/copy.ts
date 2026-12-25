// Everything the person reads about coverage lives here.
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
export const VIEWING_ZONE_RULE = 'Days, weekdays and hours follow the viewing time zone you chose, so changing it can move a message to another day.'

export const PANEL_TITLE ="What this export can't tell you"

export const PANEL_ITEMS = [
  'It only holds the messages you sent. Messages other people sent to you are not in it.',
  'So it cannot show reply rates, how fast anyone answered, who started a conversation or who wrote more.',
  'A conversation has no name and no link to the other person, so it cannot say who anyone was or whether two conversations were with the same person.',
  'Each report covers its own span of time. Dates outside that span are unknown, not quiet.',
  `${VIEWING_ZONE_RULE} They do not follow where you were when you sent each message.`,
  'Grindr says deleting something may only remove it from your phone, so the export can still hold messages you deleted in the app.',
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

export const weekCellRange = (weekday: string, hour: number) => `${weekCellName(weekday, hour)} to ${String((hour + 1) % 24).padStart(2, '0')}:00`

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

export const SKYLINE_TITLE = 'Every week of the made-up export as a building'
export const SKYLINE_LABEL = 'Weeks of one year of the made-up export. Use the left and right arrow keys to move between weeks, into the next or previous year at the edges, and Escape to return to the busiest week of the year.'
export const SKYLINE_EXPLORE = 'Explore this week'
export const SKYLINE_DEMO_LABEL = 'Demo data'

export const skylineWindowText = (perWindow: number) => (perWindow === 1 ? 'one for each night message' : `one for every ${perWindow} night messages or fewer`)

type SkylineWeek = { state: 'full' | 'partial' | 'outside'; messages: number; night: number; conversations: number; windows: number }

export const SKYLINE_YEAR_LABEL = 'Year'

// A week that the chat report does not reach is unknown, whether it lies past the ends of the export or between its reports.
export const skylineStateText = (state: SkylineWeek['state']) => (state === 'outside' ? 'not in your export' : timelineStateText('week', state))

export function skylineHeadline(name: string, week: SkylineWeek, busiest: boolean, year: number) {
  if (week.state === 'outside') return `Week of ${name}: ${skylineStateText('outside')}.`
  if (week.messages === 0) return `Week of ${name}: no messages.`
  const count = timelineCountText(week.messages)
  return busiest ? `The week of ${name} was the busiest complete week of ${year}, with ${count}.` : `Week of ${name}: ${count}.`
}

export function skylineDetail(week: SkylineWeek, perWindow: number) {
  if (week.state === 'outside' || week.messages === 0) return ''
  const conversations = `Across ${formatCount(week.conversations)} ${week.conversations === 1 ? 'conversation' : 'conversations'} that week.`
  const night = `${week.night === 0 ? 'None' : formatCount(week.night)} sent at night (${NIGHT_SPAN}).`
  const windows = week.windows === 0 ? '' : ` ${formatCount(week.windows)} lit ${week.windows === 1 ? 'window' : 'windows'}, ${skylineWindowText(perWindow)}.`
  const partial = week.state === 'partial' ? ' Partial week: the chat report covers only part of it.' : ''
  return `${conversations} ${night}${windows}${partial}`
}

export function skylineValueText(name: string, week: SkylineWeek) {
  if (week.state === 'outside') return `Week of ${name}, ${skylineStateText('outside')}`
  return `Week of ${name}, ${timelineCountText(week.messages)}, ${formatCount(week.night)} at night${week.state === 'partial' ? ', partial week' : ''}`
}

export const SKYLINE_COLUMNS = { week: 'Week starting', messages: 'Messages sent', night: 'Sent at night', conversations: 'Conversations', state: 'In the export' } as const
export const SKYLINE_CAPTION = 'Messages sent in each week of the made-up export, and how many were sent at night'

export const CONVERSATIONS_TITLE = 'Your conversations'
// The column definitions are in the "How this is counted" note, so a header says only its short word and its full name goes to screen readers.
export const SIZE_NAME = 'messages you sent'
export const SPAN_NAME = 'first to last message'
export const START_NAME = 'first message'
export const HOUR_TITLE = 'In that hour'
export const HOUR_NAME = 'messages you sent in that hour'
export const SHOW_ALL = 'Clear filter'

export const listSummaryText = (conversations: number, messages: number) =>
  `${formatCount(conversations)} ${conversations === 1 ? 'conversation' : 'conversations'} · ${formatCount(messages)} ${messages === 1 ? 'message' : 'messages'} sent`

export const hourNone = (name: string) => `No conversation has messages in ${name}.`

export const DETAIL_PLACEHOLDER = 'Choose a conversation to see how it unfolded.'
export const DETAIL_LOADING = 'Reading the conversation.'
export const DETAIL_CLOSE = 'Close conversation'
export const DETAIL_BACK = 'Back to your conversations'
export const DETAIL_TIMELINE_TITLE = 'Your messages in order'
export const SIZE_FACT = 'Messages'
export const SPAN_FACT = 'Span'
export const GAP_FACT = 'Longest gap'
export const FIRST_MESSAGE_METHOD = 'The earliest message you sent in this conversation within the chat report.'
export const FIRST_MESSAGE_CAVEAT = 'It may have been a reply, and the conversation may have started before this export begins.'
export const STARTED_EARLIER = 'May have started earlier: this is on the first day the chat report reaches, and anything before it is not in the export.'
export const NO_GAP = 'None, there is only one message'

export const categoriesText = (categories: { category: string; count: number }[]) => categories.map(({ category, count }) => `${category} (${formatCount(count)})`).join(' · ')

export const messageCountText = (count: number) => `${formatCount(count)} ${count === 1 ? 'message' : 'messages'}`
export const NO_CONVERSATIONS = 'There are no conversations in this export.'

export const GUIDE_HASH = '#export-guide'
export const GUIDE_LINK = 'How to get your Grindr export'
export const GUIDE_TITLE = GUIDE_LINK
export const GUIDE_CHECKED = 'Checked on 25 December 2026'
export const GUIDE_LEDE = 'Grindr can change these steps at any time, so check the pages linked under each step.'
export const GUIDE_NOT_AFFILIATED = 'Not affiliated with Grindr.'
export const GUIDE_SOURCE_LABEL = 'Source'
export const GUIDE_NEW_TAB = '(opens in a new tab)'
export const GUIDE_PLATFORMS = 'Grindr describes these steps for its app and does not give separate ones for iPhone and Android.'

const GRINDR_HELP = 'https://help.grindr.com/hc/en-us/articles'
export const GUIDE_DATA_PAGE = { name: 'Grindr Help Center: Accessing your personal data', url: `${GRINDR_HELP}/1500005257961-Accessing-your-personal-data` }
export const GUIDE_WEB_PAGE = { name: 'Grindr Help Center: Grindr Web', url: `${GRINDR_HELP}/16252250890771-Grindr-Web` }

export const GUIDE_STEPS = [
  { text: 'In the Grindr app, tap your profile picture, then tap Settings in the lower-left corner.', source: GUIDE_DATA_PAGE },
  { text: 'Scroll down and tap Download My Data under Security and Privacy.', source: GUIDE_DATA_PAGE },
  { text: 'Enter your Grindr password. If you made your account with a login such as Facebook or Google, Grindr skips this step.', source: GUIDE_DATA_PAGE },
  { text: 'Choose an email address for part of your data, verify it, then submit the request.', source: GUIDE_DATA_PAGE },
  { text: 'Grindr sends your data in two parts. The first downloads to your device as a ZIP file as soon as you submit. The second, with your chats, is pulled from Grindr\u2019s servers. Grindr emails you a link that expires and a separate access code to open the file.', source: GUIDE_DATA_PAGE },
  { text: 'Wait for the email. Grindr says this part typically takes a few days and should not take longer than 15 to 30 days. If nothing arrives after a week, check your spam folder, then submit the request again or contact Grindr support.', source: GUIDE_DATA_PAGE },
]

export const GUIDE_WEB_TITLE = 'On Grindr Web instead'
export const GUIDE_WEB_STEP = {
  text: 'Grindr Web is for XTRA and Unlimited subscribers. Click your profile picture, then Settings, then Download Data under Security and Privacy. Click Start, enter your email address, click Send Confirmation and enter the code Grindr emails you. Grindr emails you when the data is ready, which can take up to 30 days.',
  source: GUIDE_WEB_PAGE,
}

export const GUIDE_OPEN_TITLE = 'Then open it here'
export const GUIDE_OPEN_STEPS = [
  'If you have the extracted folder, go back to the first page, choose Open your export and pick that folder.',
  'If you have a ZIP file, go back to the first page, open Open a ZIP file or get folder help, choose Choose the zip, type the access code from Grindr\u2019s email as the password and choose Open the zip.',
]
export const GUIDE_OPEN_NOTE = 'Nothing is uploaded. Your browser may say it will upload the files, but it only lets this page read them.'

export const SITE_NAME = 'After Hours'
export const SKIP_LINK = 'Skip to main content'
export const INTRO_TITLE = 'Your export at a glance'
export const RESULT_TITLE = 'Your export'
export const RESULT_DEMO_TITLE = 'Your made-up export'
export const CHECK_TITLE = 'Check it yourself'
export const ERROR_TITLE = 'That did not work'
export const screenTitle = (screen: string | null) => (screen ? `${screen} | ${SITE_NAME}` : SITE_NAME)

export const SHOW_TEXT = 'Show text'
export const SHOW_TEXT_NOTE =
  'Off each time you open a conversation. Anything that looks like a phone number, email address, link or @handle stays hidden even when text is shown. This is a best guess, so a number written out in words is not caught.'
export const TEXT_LOADING = 'Reading the text.'
export const NO_TEXT = 'No text to show in this conversation.'
export const textCutText = (preview: number, length: number) =>
  `This message is ${formatCount(length)} characters long. The preview stops after ${formatCount(preview)} characters, counted after contact details are hidden.`

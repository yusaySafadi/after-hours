// What each number counts and leaves out. The rules here reuse the wording and constants the rest of the site already uses, so a note and its explanation cannot drift apart.
import { BLOCK_HOURS, BLOCKS, blockName, PHONE_MAX_WIDTH, RAMP_STEPS } from './heatmap'
import {
  DUPLICATE_RULE,
  FIRST_MESSAGE_CAVEAT,
  FIRST_MESSAGE_METHOD,
  formatCount,
  NIGHT_SPAN,
  STARTED_EARLIER,
  TIMELINE_UNIT,
} from './copy'
import { CATEGORIES } from './detail'
import { MEDIAN_HALF_LIMIT_PERCENT, MIN_COMPLETE_PERIODS, MIN_CONVERSATIONS, MIN_HEATMAP_MESSAGES, MIN_PEAK_MESSAGES, type MethodId } from './insights'

export const METHOD_TITLE = 'How this is counted'

export const VIEWING_ZONE_RULE = 'Days, weekdays and hours follow the viewing time zone you chose, so changing it can move a message to another day.'

const ONLY_SENT = 'Only messages you sent are in an export, so messages other people sent to you are never counted.'

const DUPLICATE_DEFINITION = `${DUPLICATE_RULE} That is a record that repeats another in the same conversation, at the same millisecond, with the same message type and the same content.`

const UNKNOWN_TYPE_RULE = 'A message with no message type still counts. It is listed as Other.'

export const NIGHT_RULE = `Night is ${NIGHT_SPAN} in the viewing time zone. It belongs to the evening it starts, so 01:00 on a Sunday is part of Saturday night.`

export const TOTAL_METHOD = [
  'Every message you sent with a readable time, in every conversation in the chat report.',
  'A message without a readable time, and a conversation without a readable list of messages, are skipped and not counted.',
  DUPLICATE_DEFINITION,
  UNKNOWN_TYPE_RULE,
  ONLY_SENT,
  'The other reports in your export, such as locations, are not counted here.',
  'The two dates are the days of your first and last message.',
]

export function weekMethod(max: number, blockMax?: number) {
  const blocks = blockMax !== undefined
  const busiest = blocks ? blockMax : max
  return [
    'Each cell counts the messages you sent in that hour of that weekday, added up over your whole export. So Monday 21:00 adds up every Monday.',
    ...(blocks
      ? [`On a screen ${PHONE_MAX_WIDTH} pixels wide or narrower, the day has ${BLOCKS} blocks of ${BLOCK_HOURS} hours, such as ${blockName(0)}. Each cell adds up the messages in its block.`]
      : []),
    VIEWING_ZONE_RULE,
    `The colour has ${RAMP_STEPS} steps. Each step covers an equal share of the busiest ${blocks ? 'block' : 'hour'}, which has ${formatCount(busiest)} ${busiest === 1 ? 'message' : 'messages'}. ${blocks ? 'Blocks' : 'Hours'} with none have no colour.`,
    DUPLICATE_RULE,
  ]
}

export function timelineMethod(zoom: 'day' | 'week' | 'month') {
  const { noun } = TIMELINE_UNIT[zoom]
  return [
    `Each bar counts the messages you sent in that ${noun}. ${DUPLICATE_RULE}`,
    VIEWING_ZONE_RULE,
    zoom === 'week' ? 'Weeks start on a Monday.' : null,
    `A ${noun} the chat report does not reach is unknown, not zero. A ${noun} it reaches with no messages is zero.`,
  ].filter((line): line is string => line !== null)
}

export function skylineMethod(perWindow: number) {
  return [
    'One year is shown at a time. Each building is one week, Monday to Sunday, and a week belongs to the year of its Monday. A week the export does not reach is an empty lot, drawn as a dashed outline, and it is unknown, not zero. A building\'s height is the messages sent that week, on one scale shared by every building and every year. A week with too few messages to hold a window is drawn one window tall.',
    NIGHT_RULE,
    'A message counts in the week of its own date, so 01:00 on a Monday counts in the new week even though that night began on Sunday.',
    `Each lit window stands for night messages. All buildings share one window scale, the smallest at which every building fits its windows: ${perWindow === 1 ? 'one window for each night message' : `one window stands for ${perWindow} night messages or fewer`}.`,
    `The moon hangs over the busiest complete week of the year shown. It needs at least ${MIN_COMPLETE_PERIODS} complete weeks in the export, and only complete weeks compete, so a partial week is drawn as an outline and never chosen, even when it is taller. If two weeks tie, the earlier one gets it.`,
    VIEWING_ZONE_RULE,
    DUPLICATE_RULE,
  ]
}

export const LIST_METHOD = [
  `Size is your message count in that conversation. ${DUPLICATE_RULE}`,
  'Span is the time from your first message in it to your last.',
  `Start is the earliest message you sent in it. ${FIRST_MESSAGE_CAVEAT}`,
  VIEWING_ZONE_RULE,
  'A conversation is never linked to a person, so two of them may be with the same person.',
]

export function hourMethod(name: string) {
  return [`The last column counts the messages you sent in each conversation during ${name}, on any week. Conversations with none are left out.`]
}

export const FACTS_METHOD = [
  `First message: ${FIRST_MESSAGE_METHOD} ${FIRST_MESSAGE_CAVEAT}`,
  `Conversation size: how many messages you sent in it. ${DUPLICATE_RULE}`,
  'Conversation span: the time from the first message to the last.',
  'Longest quiet gap: the longest time between two messages you sent one after the other. With one message there is no gap.',
  `Message categories: ${CATEGORIES.join(', ')}. ${UNKNOWN_TYPE_RULE}`,
  `Flag on the first message: ${STARTED_EARLIER}`,
  ONLY_SENT,
]

export const COVERAGE_METHOD = [
  'Each row shows the earliest and latest day found in that report, in the viewing time zone.',
  'A report can be empty, missing from the export or unreadable. These are shown as such, and nothing is guessed for them.',
  'Days outside a report are unknown, not empty. The line above says where the chat report begins.',
]

export const INTRO_METHOD = {
  coverage: ['The first and last day of your chat report, in the viewing time zone. The other reports have their own dates, shown in the explorer.'],
  messages: [...TOTAL_METHOD.slice(0, 4)],
  week: [
    `The share is your messages sent at night divided by all your messages, rounded to a whole percent. ${NIGHT_RULE}`,
    'The busiest day is the weekday with the most messages, added up over your whole export, in the viewing time zone.',
  ],
  first: [FIRST_MESSAGE_METHOD, FIRST_MESSAGE_CAVEAT, 'It is the earliest first message across all your conversations.'],
  longest: ['The conversation in which you sent the most messages. If two tie, the one with the longer span wins.', DUPLICATE_RULE],
}

export const INSIGHT_METHOD: Record<MethodId, string[]> = {
  'busiest-hour': [
    `The sentence above the heatmap appears only with at least ${MIN_HEATMAP_MESSAGES} messages in all and at least ${MIN_PEAK_MESSAGES} in the busiest hour. These limits are product choices, not statistics.`,
    'The weekday is the calendar weekday in the viewing time zone, so 01:00 on a Sunday is Sunday here, unlike the night rule. If two hours tie, both are named. With three or more, the sentence says each had the same count. Every tied hour is marked: dashed in the heatmap, and called a busiest hour in its label and in the table.',
  ],
  'busiest-period': [
    `The sentence above the chart appears only with at least ${MIN_COMPLETE_PERIODS} complete periods and a busiest one above zero. These limits are product choices, not statistics.`,
    'Only complete periods compete, so a partial period or one outside the chat report is never named, even when its bar is taller. If two periods tie, both are named. With three or more, the sentence counts them, and all of them are marked.',
  ],
  'list-summary': [
    `Without an hour chosen, the sentence appears only with at least ${MIN_CONVERSATIONS} conversations. This limit is a product choice, not a statistic.`,
    `It tells you the share of conversations in which you sent one message when that is half or more. Otherwise it gives the lower middle size. When ties put more than ${MEDIAN_HALF_LIMIT_PERCENT}% at or under that size, it gives the actual percentage instead of "half".`,
    'With an hour chosen, it appears whenever that hour has at least one conversation, and it adds up your messages from that hour only, not the full conversation sizes.',
  ],
  'detail-span': [
    'The span is the time from the first message you sent in this conversation to the last. It does not say how long anyone was messaging.',
    'Times are the recorded times, so messages with the same recorded time are said to share it.',
  ],
}

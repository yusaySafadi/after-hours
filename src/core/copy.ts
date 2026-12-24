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

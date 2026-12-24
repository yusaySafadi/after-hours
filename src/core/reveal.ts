import type { ChatModel, ChatTexts } from './normalise'

export const TEXT_LIMIT = 280

export type RevealedText = {
  // Null for a message that has no text, such as a photo.
  text: string | null
  // Characters in the whole message before masking and truncation.
  length: number
  truncated: boolean
}

const EMAIL = /[^\s@<>()[\]]+@[^\s@<>()[\]]+\.[^\s@<>()[\]]+/g
// A link ends before trailing punctuation. Without a scheme it is a dotted name ending in a lowercase 2 to 24 letter part, optionally followed by a port and a path, query or fragment.
const LINK_END = String.raw`(?=[.,;:!?)\]'"]*(?:\s|$))`
const LINK = new RegExp(
  String.raw`\b(?:https?:\/\/|www\.)\S+?${LINK_END}|(?<![@\w.-])[\w-]+(?:\.[\w-]+)*\.[a-z]{2,24}(?![\w-])(?::\d+)?(?:[/?#]\S*?)?${LINK_END}`,
  'gi',
)
const HANDLE = /(?<![\p{L}\p{N}_@])@[\p{L}\p{N}_]+(?:[.-][\p{L}\p{N}_]+)*/gu
// A digit run that may be broken by spaces, dots, dashes or brackets, so "0151 234 5678" and "0 1 5 1" are both caught.
const NUMBER = /[+(]?\d(?:[\s().-]*\d){6,}/g

// Contact details stay hidden even when the text is shown (ADR 0012). Emails go first so a handle inside one is not masked twice.
export function maskContacts(text: string) {
  return text
    .replace(EMAIL, '[hidden email]')
    .replace(LINK, '[hidden link]')
    .replace(HANDLE, '[hidden handle]')
    .replace(NUMBER, '[hidden number]')
}

const segmenter = new Intl.Segmenter()
const characters = (text: string) => [...segmenter.segment(text)].map((part) => part.segment)

// The text of one conversation, in the same order as its messages in conversationDetail, masked and cut to the limit.
export function revealText(model: ChatModel, texts: ChatTexts, key: number): RevealedText[] | null {
  const messages = model.conversations[key]?.messages
  const words = texts[key]
  if (!messages || !words || messages.length === 0) return null

  return messages
    .map((_, i) => i)
    .sort((a, b) => messages[a].at - messages[b].at)
    .map((i) => {
      const raw = words[i]
      if (raw === null) return { text: null, length: 0, truncated: false }
      // Masking comes before cutting, so a limit that falls inside a phone number cannot leave half of it showing.
      const shown = characters(maskContacts(raw))
      const truncated = shown.length > TEXT_LIMIT
      return { text: shown.slice(0, TEXT_LIMIT).join(''), length: characters(raw).length, truncated }
    })
}

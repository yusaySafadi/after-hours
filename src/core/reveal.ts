import type { ChatModel, ChatTexts } from './normalise'

export const TEXT_LIMIT = 280
// Masking works on at most this many characters, so a huge message costs a bounded amount of work.
const MASK_BOUND = 4 * TEXT_LIMIT

export type RevealedText = {
  // Null for a message that has no text, such as a photo.
  text: string | null
  // Characters in the whole message before masking and truncation.
  length: number
  truncated: boolean
}

const DIGIT = /\p{Nd}/u
const NUMBER_PART = /^[\p{Nd}()./\-_·+]+$/u
const DOT_BETWEEN = /[\p{L}\p{N}]\.\p{L}|\p{L}\.\p{N}/u
const SCHEME_OR_WWW = /:\/\/|www\./i
const DOTTED_LETTERS = /^(?:\p{L}\.)+\p{L}?\.?$/u
const EMAIL = /[^@]@[^@]/
const ALNUM = /[\p{L}\p{N}]/u

function digitCount(token: string) {
  let count = 0
  for (const char of token) if (DIGIT.test(char)) count++
  return count
}

// The word without the brackets, quotes and punctuation around it, but keeping its dots.
function core(token: string) {
  let start = 0
  let end = token.length
  while (start < end && !/[\p{L}\p{N}.]/u.test(token[start])) start++
  while (end > start && !/[\p{L}\p{N}.]/u.test(token[end - 1])) end--
  return token.slice(start, end)
}

function classify(token: string) {
  if (token.includes('@') && ALNUM.test(token)) return EMAIL.test(token) ? '[hidden email]' : '[hidden handle]'
  if (SCHEME_OR_WWW.test(token) || (DOT_BETWEEN.test(token) && !DOTTED_LETTERS.test(core(token)))) return '[hidden link]'
  if (digitCount(token) >= 7) return '[hidden number]'
  return null
}

// Each whole word is masked, with whatever brackets or punctuation are stuck to it (ADR 0012). Words are cut at spaces, so nothing here can backtrack.
export function maskContacts(text: string) {
  const parts = text.split(/(\s+)/)
  const out = parts.slice()
  const kinds = parts.map((part, i) => (i % 2 === 0 && part !== '' ? classify(part) : null))
  kinds.forEach((kind, i) => {
    if (kind) out[i] = kind
  })

  // A number can be spread over several words, so a run of words made only of digits and separators is judged together.
  let i = 0
  while (i < parts.length) {
    const eligible = (at: number) => at < parts.length && parts[at] !== '' && NUMBER_PART.test(parts[at]) && (kinds[at] === null || kinds[at] === '[hidden number]')
    if (i % 2 !== 0 || !eligible(i)) {
      i++
      continue
    }
    let end = i
    while (eligible(end + 2) && parts[end + 1] !== undefined) end += 2
    let first = i
    let last = end
    while (first <= last && digitCount(parts[first]) === 0) first += 2
    while (last >= first && digitCount(parts[last]) === 0) last -= 2
    let digits = 0
    for (let at = first; at <= last; at += 2) digits += digitCount(parts[at])
    if (digits >= 7) {
      out[first] = '[hidden number]'
      for (let at = first + 1; at <= last; at++) out[at] = ''
    }
    i = end + 2
  }
  return out.join('')
}

let segmenter: Intl.Segmenter | null = null

function characters(text: string) {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)
  segmenter ??= new Intl.Segmenter()
  return Array.from(segmenter.segment(text), (part) => part.segment)
}

// A message cut at the bound can end inside a word or a number, so the last word and any digits before it are left out.
function withoutPartialEnd(text: string) {
  const parts = text.split(/(\s+)/)
  while (parts.length > 0 && (parts[parts.length - 1] === '' || /^\s+$/.test(parts[parts.length - 1]))) parts.pop()
  parts.pop()
  while (parts.length > 0) {
    const last = parts[parts.length - 1]
    if (last === '' || /^\s+$/.test(last) || NUMBER_PART.test(last)) parts.pop()
    else break
  }
  return parts.join('')
}

function revealOne(raw: string): RevealedText {
  const all = characters(raw)
  const cut = all.length > MASK_BOUND
  const head = cut ? withoutPartialEnd(all.slice(0, MASK_BOUND).join('')) : raw
  // Masking comes before cutting to the limit, so the limit cannot leave half a number showing.
  const shown = characters(maskContacts(head))
  return { text: shown.slice(0, TEXT_LIMIT).join(''), length: all.length, truncated: cut || shown.length > TEXT_LIMIT }
}

// The text of one conversation, in the same order as its messages in conversationDetail, masked and cut to the limit.
export function revealText(model: ChatModel, texts: ChatTexts, key: number): RevealedText[] {
  const messages = model.conversations[key]?.messages
  const words = texts[key]
  if (!messages || !words) return []

  return messages
    .map((_, i) => i)
    .sort((a, b) => messages[a].at - messages[b].at)
    .map((i) => {
      const raw = words[i]
      return raw === null ? { text: null, length: 0, truncated: false } : revealOne(raw)
    })
}

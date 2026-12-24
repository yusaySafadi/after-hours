import type { ChatModel, ChatTexts } from './normalise'

export const TEXT_LIMIT = 280
// Masking works on at most this many characters, so a huge message costs a bounded amount of work.
const MASK_BOUND = 4 * TEXT_LIMIT
// A longer message is never segmented in full: only this many UTF-16 units of it are read for the preview.
const READ_BOUND = 20_000

export type RevealedText = {
  // Null for a message that has no text, such as a photo.
  text: string | null
  // Characters in the whole message before masking and truncation.
  length: number
  truncated: boolean
}

// Every pattern below is applied to text that has been through NFKC, which already turns fullwidth, circled and superscript forms into plain ones.
const DIGIT = /\p{Nd}/u
const NUMBER_PART = /^[\p{Nd}()./\-_·+,;\u2010-\u2015\u2212]+$/u
const DOT_BETWEEN = /[\p{L}\p{N}]\.\p{L}|\p{L}\.\p{N}/u
const SCHEME_OR_WWW = /:\/\/|www\.|\b(?:https?|ftps?|wss?):/i
const SCHEME_ONLY = /^\W*(?:https?|ftps?|wss?):[\\/]*$/i
const LOCALHOST = /(?:^|[^\p{L}\p{N}])localhost(?![\p{L}\p{N}])/iu
const DOTTED_LETTERS = /^(?:\p{L}\.)+\p{L}?\.?$/u
const EMAIL = /[^@]@[^@]/
const ALNUM = /[\p{L}\p{N}]/u
const BRIDGE_WORD = /^\p{L}{1,5}$/u
const PHONE_START = /^[0+(]/
// Platform names that people write before a handle without an at sign ("insta: name").
const PLATFORMS = new Set(['insta', 'instagram', 'ig', 'snap', 'snapchat', 'tiktok', 'telegram', 'tg', 'wa', 'whatsapp', 'x', 'twitter'])
// A spelled-out "dot" only counts as part of an address when one of these follows it.
const ENDINGS = new Set(['com', 'net', 'org', 'io', 'co', 'uk', 'de', 'me', 'app', 'dev', 'info', 'biz', 'fr', 'nl', 'us', 'ca', 'au', 'xyz'])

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

// The written-out dots and at signs people use to dodge filters become real ones.
function normalise(token: string) {
  return token
    .normalize('NFKC')
    .replace(/\u3002/g, '.')
    .replace(/[[({](?:\.|dot)[\])}]/gi, '.')
    .replace(/[[({]at[\])}]/gi, '@')
}

type Marker = 'at' | 'dot' | 'bare-at' | 'bare-dot' | null

// A word on its own that stands for an at sign or a dot: bracketed ("[at]", "(dot)") or bare ("at", "dot").
function marker(raw: string): Marker {
  const word = raw.normalize('NFKC')
  if (/^[[({]at[\])}]$/i.test(word)) return 'at'
  if (/^[[({](?:\.|dot)[\])}]$/i.test(word)) return 'dot'
  if (/^at$/i.test(word)) return 'bare-at'
  if (/^dot$/i.test(word)) return 'bare-dot'
  return null
}

function classify(token: string) {
  if (token.includes('@') && ALNUM.test(token)) return EMAIL.test(token) ? '[hidden email]' : '[hidden handle]'
  if (SCHEME_OR_WWW.test(token) || LOCALHOST.test(token) || (DOT_BETWEEN.test(token) && !DOTTED_LETTERS.test(core(token)))) return '[hidden link]'
  if (digitCount(token) >= 7) return '[hidden number]'
  const colon = token.indexOf(':')
  if (colon > 0 && PLATFORMS.has(core(token.slice(0, colon)).toLowerCase()) && ALNUM.test(token.slice(colon))) return '[hidden handle]'
  return null
}

// Each whole word is masked, with whatever brackets or punctuation are stuck to it (ADR 0012). Words are cut at spaces, so nothing here can backtrack.
export function maskContacts(text: string) {
  const parts = text.split(/(\s+)/)
  const norm = parts.map((part, i) => (i % 2 === 0 ? normalise(part) : part))
  const out = parts.slice()
  const kinds: (string | null)[] = norm.map((part, i) => (i % 2 === 0 && part !== '' ? classify(part) : null))
  kinds.forEach((kind, i) => {
    if (kind) out[i] = kind
  })

  const isWord = (at: number) => at >= 0 && at < parts.length && at % 2 === 0 && ALNUM.test(norm[at]) && marker(parts[at]) === null
  const replace = (first: number, last: number, label: string) => {
    out[first] = label
    kinds[first] = label
    for (let at = first + 1; at <= last; at++) {
      out[at] = ''
      kinds[at] = label
    }
  }

  // A link whose scheme was split from its host ("https:/ /host").
  for (let at = 0; at < parts.length; at += 2) {
    if (norm[at] !== '' && SCHEME_ONLY.test(norm[at]) && isWord(at + 2)) replace(at, at + 2, '[hidden link]')
  }

  // An address written with words or brackets ("name [at] host [dot] com"). A bare "at" or "dot" only counts when the rest has the shape of an address.
  const dot = (at: number) => {
    const kind = marker(parts[at] ?? '')
    return kind === 'dot' || (kind === 'bare-dot' && ENDINGS.has(core(norm[at + 2] ?? '').replace(/\.+$/, '').toLowerCase()))
  }
  for (let at = 2; at < parts.length; at += 2) {
    const kind = marker(parts[at])
    if (kind === null || !isWord(at - 2) || !isWord(at + 2)) continue
    if (kind === 'bare-at' && !(dot(at + 4) && isWord(at + 6))) continue
    if (kind === 'bare-dot' && !dot(at)) continue
    let first = at - 2
    let last = at + 2
    while (marker(parts[first - 2] ?? '') === 'dot' && isWord(first - 4)) first -= 4
    while (dot(last + 2) && isWord(last + 4)) last += 4
    replace(first, last, kind === 'at' || kind === 'bare-at' ? '[hidden email]' : '[hidden link]')
    at = last
  }

  // A number can be spread over several words, so a run of words made only of digits and separators is judged together.
  const eligible = (at: number) => at < parts.length && parts[at] !== '' && NUMBER_PART.test(norm[at]) && (kinds[at] === null || kinds[at] === '[hidden number]')
  let i = 0
  while (i < parts.length) {
    if (i % 2 !== 0 || !eligible(i)) {
      i++
      continue
    }
    // One short word inside a run joins it only when the run starts like a phone number ("0151 two 2345678"), so "2019 and 2023" stays.
    const phone = PHONE_START.test(norm[i])
    let end = i
    for (;;) {
      if (eligible(end + 2)) end += 2
      else if (phone && digitCount(norm[end]) >= 3 && kinds[end + 2] === null && BRIDGE_WORD.test(norm[end + 2] ?? '') && eligible(end + 4) && digitCount(norm[end + 4]) >= 3) end += 4
      else break
    }
    let first = i
    let last = end
    while (first <= last && digitCount(norm[first]) === 0) first += 2
    while (last >= first && digitCount(norm[last]) === 0) last -= 2
    let digits = 0
    for (let at = first; at <= last; at += 2) digits += digitCount(norm[at])
    if (digits >= 7) replace(first, last, '[hidden number]')
    i = end + 2
  }

  // A handle after a platform name and a colon ("insta: name"). This comes last so that a number after the name is masked as a number.
  for (let at = 0; at + 2 < parts.length; at += 2) {
    if (norm[at].endsWith(':') && PLATFORMS.has(core(norm[at]).toLowerCase()) && kinds[at + 2] === null && ALNUM.test(norm[at + 2])) replace(at + 2, at + 2, '[hidden handle]')
  }
  return out.join('')
}

let segmenter: Intl.Segmenter | null = null

function characters(text: string) {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)
  segmenter ??= new Intl.Segmenter()
  return Array.from(segmenter.segment(text), (part) => part.segment)
}

// Code points counted without building anything, for a message too long to segment in full.
function codePoints(text: string) {
  let count = text.length
  for (let i = 0; i + 1 < text.length; i++) {
    const unit = text.charCodeAt(i)
    const next = text.charCodeAt(i + 1)
    if (unit >= 0xd800 && unit < 0xdc00 && next >= 0xdc00 && next < 0xe000) {
      count--
      i++
    }
  }
  return count
}

// A message cut at the bound can end inside a word or a number, so the last word and any digits before it are left out.
function withoutPartialEnd(text: string) {
  const parts = text.split(/(\s+)/)
  while (parts.length > 0 && (parts[parts.length - 1] === '' || /^\s+$/.test(parts[parts.length - 1]))) parts.pop()
  parts.pop()
  while (parts.length > 0) {
    const last = parts[parts.length - 1]
    const before = (parts[parts.length - 3] ?? '').normalize('NFKC')
    const bridge = BRIDGE_WORD.test(last.normalize('NFKC')) && NUMBER_PART.test(before) && digitCount(before) > 0
    if (last === '' || /^\s+$/.test(last) || NUMBER_PART.test(last.normalize('NFKC')) || bridge) parts.pop()
    else break
  }
  return parts.join('')
}

function revealOne(raw: string): RevealedText {
  const long = raw.length > READ_BOUND
  const all = characters(long ? raw.slice(0, READ_BOUND) : raw)
  // Past the read bound the length is counted in code points, which can be a little above what a reader sees for combining marks.
  const length = long ? codePoints(raw) : all.length
  const cut = long || all.length > MASK_BOUND
  const head = cut ? withoutPartialEnd(all.slice(0, MASK_BOUND).join('')) : raw
  // Masking comes before cutting to the limit, so the limit cannot leave half a number showing.
  const shown = characters(maskContacts(head))
  return { text: shown.slice(0, TEXT_LIMIT).join(''), length, truncated: cut || shown.length > TEXT_LIMIT }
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

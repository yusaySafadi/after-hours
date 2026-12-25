// The Methods page reads GLOSSARY.md itself, so a term is defined once, there.
import text from '../../GLOSSARY.md?raw'

export type GlossaryTerm = { term: string; definition: string }

export function glossaryTerms(): GlossaryTerm[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split('\n'))
    .filter((lines) => /^\*\*.+\*\*:$/.test(lines[0]))
    .map(([head, ...rest]) => ({
      term: head.slice(2, -3),
      definition: rest
        .filter((line) => !line.startsWith('_Avoid_'))
        .join(' ')
        .trim(),
    }))
}

// Every glossary term is in exactly one of these lists, and a test fails when a new term is in none.
export const TERMS_SHOWN = [
  'Export',
  'Report',
  'Coverage',
  'Demo export',
  'Conversation',
  'Other person',
  'Message',
  'Message type',
  'Message category',
  'Character',
  'Viewing time zone',
  'Masking',
  'Explorer',
  'Skyline',
  'Window',
  'Moon',
  'Intro',
]

// These have a rule that the page states in full under the number it belongs to.
export const TERMS_DEFINED_ABOVE = ['First message', 'Conversation size', 'Conversation span', 'Duplicate record', 'Night']

export const TERMS_NOT_IN_USE = ['Session', "Grindr's guess", 'Star field', 'Star', 'Slice']

export function wordsUsed(): GlossaryTerm[] {
  const all = glossaryTerms()
  return TERMS_SHOWN.map((term) => all.find((entry) => entry.term === term)!)
}

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

const TOKENISED = /^(padding|margin|gap|row-gap|column-gap|font-size|font|border-radius)(-[a-z]+)?$/
const RAW_LENGTH = /-?\d*\.?\d+(px|rem|em)\b/

// Hairline gaps between grid cells and between day bars are deliberately not on the spacing scale.
const ALLOWED = new Set(['gap: 3px', 'gap: 1px'])

function declarations() {
  const found: { selector: string; text: string; property: string; value: string }[] = []
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim()
    if (selector === ':root') continue
    for (const part of match[2].split(';')) {
      const at = part.indexOf(':')
      if (at < 0) continue
      const property = part.slice(0, at).trim()
      const value = part.slice(at + 1).trim()
      found.push({ selector, text: `${property}: ${value}`, property, value })
    }
  }
  return found
}

describe('styles.css tokens', () => {
  it('has no raw spacing, font size or radius values outside :root', () => {
    const raw = declarations()
      .filter(({ property, value, text }) => TOKENISED.test(property) && !ALLOWED.has(text) && RAW_LENGTH.test(value.replace(/var\([^)]*\)/g, '')))
      .map(({ selector, text }) => `${selector} { ${text} }`)
    expect(raw).toEqual([])
  })

  it('defines the scales once in :root', () => {
    const root = /:root\s*\{([^}]*)\}/.exec(css)![1]
    const names = (prefix: string) => [...root.matchAll(new RegExp(`--${prefix}\\d*:`, 'g'))].length
    expect(names('s')).toBe(6)
    expect(names('t-[a-z]+')).toBe(6)
    expect(names('r-[a-z]+')).toBe(3)
  })

  it('applies button and link hover colours only where a pointer can hover', () => {
    const loose = [...css.matchAll(/(?:^|\})\s*([^{}@]*:hover[^{}]*)\{/g)].map((match) => match[1].trim()).filter((selector) => /^\.(choice|zipform|method)/.test(selector))
    expect(loose).toEqual([])
  })

  it('keeps pinch zoom on the intro while it handles swipes', () => {
    const touch = [...css.matchAll(/touch-action:\s*([^;]+);/g)].map((match) => match[1])
    expect(touch.length).toBeGreaterThan(0)
    for (const value of touch) expect(value).toContain('pinch-zoom')
  })
})

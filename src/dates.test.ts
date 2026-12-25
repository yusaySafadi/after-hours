import { describe, expect, it } from 'vitest'
import { shortDate } from './dates'

describe('shortDate', () => {
  it('writes the day, a three letter month and the year', () => {
    expect(shortDate('2026-06-23')).toBe('23 Jun 2026')
    expect(shortDate('2024-03-01')).toBe('1 Mar 2024')
  })

  it('always uses three letters, also for September', () => {
    expect(shortDate('2025-09-30')).toBe('30 Sep 2025')
  })
})

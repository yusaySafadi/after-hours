import { describe, expect, it } from 'vitest'
import { analyze } from './analyze'
import { demoExport } from './demo'

describe('demoExport', () => {
  it('is identical for the same seed and different for another', () => {
    expect(demoExport(1)).toEqual(demoExport(1))
    expect(demoExport(1)).not.toEqual(demoExport(2))
  })

  it('grows by whole demos with the scale and keeps the first demo as it was', () => {
    const big = demoExport(1, 10)
    expect(big.chat_report.conversations).toHaveLength(1500)
    expect(big.chat_report.conversations.slice(0, 150)).toEqual(demoExport(1).chat_report.conversations)
  })

  it('passes through analyze with messages inside the made-up coverage window', () => {
    const result = analyze(demoExport())
    expect(result.totalMessages).toBeGreaterThan(100)
    expect(result.firstAt).toBeGreaterThanOrEqual(Date.UTC(2023, 2, 4))
    expect(result.lastAt).toBeLessThanOrEqual(Date.UTC(2026, 11, 20, 1))
  })
})

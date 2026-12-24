import { describe, expect, it } from 'vitest'
import { analyze, legendSteps, rampStep, WEEKDAYS } from './analyze'
import { demoExport } from './demo'
import { BLOCK_HOURS, BLOCKS, blockCounts, blockName } from './heatmap'

const msg = (time: string, text: string) => ({ time, type: 'Text', body: { text } })

// Hand-worked. Berlin is UTC+1 until 01:00 UTC on Sunday 2024-03-31, then UTC+2 (02:00 never happens that night).
// 2024-01-01 and 2024-04-01 are Mondays, 2024-03-30 is a Saturday.
//
// UTC time               Berlin local          UTC cell       Berlin cell
// 2024-01-01 09:00       Mon 10:00             Mon 9          Mon 10
// 2024-01-01 23:30       Tue 00:30             Mon 23         Tue 0
// 2024-03-30 22:30       Sat 23:30             Sat 22         Sat 23
// 2024-03-30 23:30       Sun 00:30             Sat 23         Sun 0
// 2024-03-31 00:59       Sun 01:59             Sun 0          Sun 1
// 2024-03-31 01:00       Sun 03:00 (CEST)      Sun 1          Sun 3
// 2024-03-31 01:30       Sun 03:30 (CEST)      Sun 1          Sun 3
// 2024-04-01 10:00       Mon 12:00 (CEST)      Mon 10         Mon 12
const fixture = {
  chat_report: {
    conversations: [
      {
        messages: [
          msg('2024-01-01T09:00:00.000Z', 'a'),
          msg('2024-01-01T23:30:00.000Z', 'b'),
          msg('2024-03-30T22:30:00.000Z', 'c'),
          msg('2024-03-30T23:30:00.000Z', 'd'),
        ],
      },
      {
        messages: [
          msg('2024-03-31T00:59:00.000Z', 'e'),
          msg('2024-03-31T01:00:00.000Z', 'f'),
          msg('2024-03-31T01:30:00.000Z', 'g'),
          msg('2024-04-01T10:00:00.000Z', 'h'),
        ],
      },
    ],
  },
}

function filled(week: { cells: number[][] }) {
  const out: Record<string, number> = {}
  week.cells.forEach((row, day) =>
    row.forEach((count, hour) => {
      if (count > 0) out[`${WEEKDAYS[day].slice(0, 3)} ${hour}`] = count
    }),
  )
  return out
}

describe('week counts', () => {
  it('counts the cells in UTC', () => {
    const { week } = analyze(fixture, { timeZone: 'UTC' })
    expect(filled(week)).toEqual({ 'Mon 9': 1, 'Mon 10': 1, 'Mon 23': 1, 'Sat 22': 1, 'Sat 23': 1, 'Sun 0': 1, 'Sun 1': 2 })
    expect(week.max).toBe(2)
  })

  it('counts the cells in Berlin across the spring daylight saving change', () => {
    const { week } = analyze(fixture, { timeZone: 'Europe/Berlin' })
    expect(filled(week)).toEqual({ 'Mon 10': 1, 'Mon 12': 1, 'Tue 0': 1, 'Sat 23': 1, 'Sun 0': 1, 'Sun 1': 1, 'Sun 3': 2 })
    expect(week.max).toBe(2)
    expect(week.cells[6][2]).toBe(0)
  })

  it('has seven rows from Monday and 24 hours', () => {
    const { week } = analyze(fixture)
    expect(week.cells).toHaveLength(7)
    for (const row of week.cells) expect(row).toHaveLength(24)
    expect(WEEKDAYS[0]).toBe('Monday')
    expect(WEEKDAYS[6]).toBe('Sunday')
  })

  it('is all empty for an export with no messages', () => {
    const { week } = analyze({ chat_report: { conversations: [] } })
    expect(week.max).toBe(0)
    expect(week.cells.flat().every((count) => count === 0)).toBe(true)
  })

  it('sums to the total for the demo in several zones', () => {
    for (const timeZone of ['UTC', 'Europe/Berlin', 'Pacific/Kiritimati', 'America/New_York']) {
      const result = analyze(demoExport(), { timeZone })
      expect(result.week.cells.flat().reduce((a, b) => a + b, 0)).toBe(result.totalMessages)
    }
  })
})

describe('ramp', () => {
  it('puts a count in one of five equal steps of the busiest cell', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => rampStep(count, 10))).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
    expect(rampStep(3, 15)).toBe(1)
    expect(rampStep(4, 15)).toBe(2)
    expect(rampStep(2, 2)).toBe(5)
    expect(rampStep(1, 2)).toBe(3)
    expect(rampStep(1, 1)).toBe(5)
  })

  it('never gives an empty cell a step', () => {
    expect(rampStep(0, 10)).toBe(0)
  })

  it('lists the counts each step covers', () => {
    expect(legendSteps(10)).toEqual([
      { step: 1, from: 1, to: 2 },
      { step: 2, from: 3, to: 4 },
      { step: 3, from: 5, to: 6 },
      { step: 4, from: 7, to: 8 },
      { step: 5, from: 9, to: 10 },
    ])
    expect(legendSteps(2)).toEqual([
      { step: 3, from: 1, to: 1 },
      { step: 5, from: 2, to: 2 },
    ])
    expect(legendSteps(0)).toEqual([])
  })
})

describe('blocks for a phone', () => {
  it('adds the 24 hours of each weekday into 6 blocks of 4 hours', () => {
    const row = new Array<number>(24).fill(0)
    row[0] = 1
    row[3] = 2
    row[4] = 4
    row[23] = 8
    const week = { cells: [row, ...Array.from({ length: 6 }, () => new Array<number>(24).fill(0))], max: 8 }
    const blocks = blockCounts(week)
    expect(blocks.cells).toHaveLength(7)
    expect(blocks.cells[0]).toEqual([3, 4, 0, 0, 0, 8])
    expect(blocks.max).toBe(8)
    expect(BLOCKS * BLOCK_HOURS).toBe(24)
  })

  it('names a block by its first and last minute', () => {
    expect(blockName(0)).toBe('00:00 to 03:59')
    expect(blockName(5)).toBe('20:00 to 23:59')
  })
})

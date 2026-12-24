import type { LocalMessage } from './local'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

export const RAMP_STEPS = 5

export type Week = {
  // cells[row][hour], rows Monday to Sunday, hours 0 to 23
  cells: number[][]
  // How many different conversations have a message in each cell, same shape as cells.
  spread: number[][]
  max: number
}

export function weekCounts(conversations: LocalMessage[][]): Week {
  const cells = WEEKDAYS.map(() => new Array<number>(24).fill(0))
  const spread = WEEKDAYS.map(() => new Array<number>(24).fill(0))
  let max = 0
  for (const messages of conversations) {
    const seen = new Set<number>()
    for (const { weekday, hour } of messages) {
      const row = (weekday + 6) % 7
      const count = ++cells[row][hour]
      if (count > max) max = count
      if (!seen.has(row * 24 + hour)) {
        seen.add(row * 24 + hour)
        spread[row][hour]++
      }
    }
  }
  return { cells, spread, max }
}

// 0 for an empty cell, otherwise 1 to 5 in equal steps of the busiest cell.
export function rampStep(count: number, max: number) {
  return count <= 0 ? 0 : Math.ceil((count * RAMP_STEPS) / max)
}

export type LegendStep = { step: number; from: number; to: number }

// The counts each step covers. A step no count can reach is left out.
export function legendSteps(max: number): LegendStep[] {
  const steps: LegendStep[] = []
  for (let step = 1; step <= RAMP_STEPS; step++) {
    const from = Math.floor((max * (step - 1)) / RAMP_STEPS) + 1
    const to = Math.floor((max * step) / RAMP_STEPS)
    if (from <= to) steps.push({ step, from, to })
  }
  return steps
}

// Up to this width (in CSS pixels) the week shows 6 blocks a day instead of 24 hours.
export const PHONE_MAX_WIDTH = 640
export const BLOCK_HOURS = 4
export const BLOCKS = 24 / BLOCK_HOURS

const clock = (hour: number, minute: string) => `${String(hour).padStart(2, '0')}:${minute}`

export const blockName = (block: number) => `${clock(block * BLOCK_HOURS, '00')} to ${clock((block + 1) * BLOCK_HOURS - 1, '59')}`

// cells[row][block], rows Monday to Sunday, each block adding up BLOCK_HOURS hours
export function blockCounts({ cells }: Week): Week {
  const blocks = cells.map((hours) => Array.from({ length: BLOCKS }, (_, block) => hours.slice(block * BLOCK_HOURS, (block + 1) * BLOCK_HOURS).reduce((sum, count) => sum + count, 0)))
  return { cells: blocks, max: Math.max(0, ...blocks.flat()) }
}

export type WeekCell = { row: number; hour: number }

// How many messages each conversation has in one cell, by conversation key. Conversations with none are left out.
export function hourCounts(conversations: LocalMessage[][], { row, hour }: WeekCell): Record<number, number> {
  const counts: Record<number, number> = {}
  conversations.forEach((messages, key) => {
    let count = 0
    for (const message of messages) if ((message.weekday + 6) % 7 === row && message.hour === hour) count++
    if (count > 0) counts[key] = count
  })
  return counts
}

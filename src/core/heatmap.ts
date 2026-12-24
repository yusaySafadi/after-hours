import type { ChatModel } from './normalise'
import { localTime } from './time'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

export const RAMP_STEPS = 5

export type Week = {
  // cells[row][hour], rows Monday to Sunday, hours 0 to 23
  cells: number[][]
  max: number
}

export function weekCounts(model: ChatModel, timeZone: string): Week {
  const cells = WEEKDAYS.map(() => new Array<number>(24).fill(0))
  let max = 0
  for (const conversation of model.conversations) {
    for (const { at } of conversation.messages) {
      const { weekday, hour } = localTime(at, timeZone)
      const count = ++cells[(weekday + 6) % 7][hour]
      if (count > max) max = count
    }
  }
  return { cells, max }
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

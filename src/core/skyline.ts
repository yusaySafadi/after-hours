import { load } from './analyze'
import { demoExport } from './demo'
import { busiestPeriods } from './insights'
import { localise, type LocalMessage } from './local'
import { isNightHour } from './time'
import { mondayOf, timeline, type TimelinePeriod, type TimelineState } from './timeline'

// Drawing units, shared by the page and the window scale so a window the scale counts is a window that fits.
export const SKYLINE_HEIGHT = 100
export const BUILDING_WIDTH = 4
export const BUILDING_GAP = 1
export const ROOF = 3
export const WINDOW_ROW = 4
// Room for one window, so even a one-message week is a building you can see and light.
export const MIN_HEIGHT = ROOF + WINDOW_ROW

export const slotsFor = (height: number) => Math.max(0, Math.floor((height - ROOF) / WINDOW_ROW))

export type Building = {
  start: string
  state: TimelineState
  messages: number
  night: number
  conversations: number
  height: number
  windows: number
}

export type Skyline = {
  buildings: Building[]
  // How many night messages one lit window stands for, the same for every building.
  perWindow: number
  // The busiest complete week, which is the only one that gets the moon.
  busiest: string | null
}

// A message counts in the week of its own local date, so 01:00 on a Monday is in the new week even though its night began on Sunday.
export function skyline(conversations: LocalMessage[][], weeks: TimelinePeriod[]): Skyline {
  const night = new Map<string, number>()
  const spread = new Map<string, number>()
  for (const messages of conversations) {
    const seen = new Set<string>()
    for (const { date, hour } of messages) {
      const start = mondayOf(date)
      if (isNightHour(hour)) night.set(start, (night.get(start) ?? 0) + 1)
      if (!seen.has(start)) {
        seen.add(start)
        spread.set(start, (spread.get(start) ?? 0) + 1)
      }
    }
  }

  const tallest = Math.max(1, ...weeks.map((week) => week.count))
  const sized = weeks.map(({ start, state, count }) => ({
    start,
    state,
    messages: count,
    night: night.get(start) ?? 0,
    conversations: spread.get(start) ?? 0,
    height: count === 0 ? 0 : Math.max(MIN_HEIGHT, (count * SKYLINE_HEIGHT) / tallest),
  }))
  const perWindow = Math.max(1, ...sized.map((week) => (week.night === 0 ? 1 : Math.ceil(week.night / slotsFor(week.height)))))
  return {
    buildings: sized.map((week) => ({ ...week, windows: Math.ceil(week.night / perWindow) })),
    perWindow,
    busiest: busiestPeriods(weeks)[0] ?? null,
  }
}

// The landing page draws this from the seeded made-up export, in the page, so nothing is requested.
export function demoSkyline(timeZone: string): Skyline {
  const { model, others } = load(demoExport())
  const { conversations } = localise(model, timeZone)
  return skyline(conversations, timeline(conversations, others, timeZone).week)
}

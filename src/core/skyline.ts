import { load } from './analyze'
import { demoExport } from './demo'
import { busiestPeriods } from './insights'
import { localise, type LocalMessage } from './local'
import { isNightHour } from './time'
import { addDays, mondayOf, timeline, type TimelinePeriod, type TimelineState } from './timeline'

// Drawing units, shared by the page and the window scale so a window the scale counts is a window that fits.
export const SKYLINE_HEIGHT = 100
export const BUILDING_WIDTH = 4
export const BUILDING_GAP = 1
export const ROOF = 3
export const WINDOW_ROW = 4
export const WINDOW_HEIGHT = 3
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

export type YearView = {
  year: number
  // One slot per Monday of the year, so slot widths stay the same within a year. Weeks the export does not reach are empty lots.
  buildings: Building[]
  busiest: string | null
  perWindow: number
}

// A week belongs to the year of its Monday, so the week of Monday 30 December 2024 is a 2024 week even though it ends in 2025.
export const weekYear = (start: string) => Number(start.slice(0, 4))

export function weeksOfYear(year: number) {
  let monday = mondayOf(`${year}-01-01`)
  if (weekYear(monday) < year) monday = addDays(monday, 7)
  const weeks: string[] = []
  for (; weekYear(monday) === year; monday = addDays(monday, 7)) weeks.push(monday)
  return weeks
}

export function skylineYears({ buildings }: Skyline) {
  if (buildings.length === 0) return []
  const first = weekYear(buildings[0].start)
  const last = weekYear(buildings[buildings.length - 1].start)
  return Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

// The moon is only ever hung once the export has enough complete weeks to name a busiest one at all.
// Each year then names its own busiest complete week, and the earlier week wins a tie.
export function yearView(data: Skyline, year: number): YearView {
  const known = new Map(data.buildings.map((building) => [building.start, building]))
  const buildings = weeksOfYear(year).map(
    (start): Building => known.get(start) ?? { start, state: 'outside', messages: 0, night: 0, conversations: 0, height: 0, windows: 0 },
  )
  let busiest: string | null = null
  if (data.busiest !== null) {
    let most = 0
    for (const { start, state, messages } of buildings) {
      if (state === 'full' && messages > most) {
        most = messages
        busiest = start
      }
    }
  }
  return { year, buildings, busiest, perWindow: data.perWindow }
}

// The year that holds the busiest complete week, so the moon shows on load.
export function defaultYear(data: Skyline) {
  const years = skylineYears(data)
  if (data.busiest !== null) return weekYear(data.busiest)
  return years[years.length - 1] ?? new Date().getUTCFullYear()
}

// The week a year opens on and Escape returns to: the moon week, else its tallest week in the export, else its first slot.
export function homeWeek(view: YearView) {
  if (view.busiest !== null) return view.busiest
  const inExport = view.buildings.filter((b) => b.state !== 'outside')
  const tallest = inExport.reduce((best, b) => (b.messages > best.messages ? b : best), inExport[0] ?? view.buildings[0])
  return tallest.start
}

// Moves by whole weeks and carries on into the next or previous year, stopping at the first and last slot of the years the export reaches.
export function stepWeek(data: Skyline, start: string, weeks: number) {
  const years = skylineYears(data)
  const first = weeksOfYear(years[0])[0]
  const lastYear = weeksOfYear(years[years.length - 1])
  const last = lastYear[lastYear.length - 1]
  const next = addDays(start, weeks * 7)
  return next < first ? first : next > last ? last : next
}

// The landing page draws this from the seeded made-up export, in the page, so nothing is requested.
export function demoSkyline(timeZone: string): Skyline {
  const { model, others } = load(demoExport())
  const { conversations } = localise(model, timeZone)
  return skyline(conversations, timeline(conversations, others, timeZone).week)
}

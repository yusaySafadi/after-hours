export type LocalTime = {
  date: string
  hour: number
  minute: number
  weekday: number
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

// Weekday is 0 for Sunday to 6 for Saturday. Daylight saving is applied for the instant itself.
export function localTime(at: number, timeZone: string): LocalTime {
  const parts: Record<string, string> = {}
  for (const { type, value } of formatterFor(timeZone).formatToParts(at)) parts[type] = value
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  }
}

function dayBefore(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10)
}

// Night runs 18:00 to 06:00 and belongs to the evening it starts, so 01:00 on a Saturday is Friday's night.
// Returns that evening's date, or null for 06:00 to 17:59.
// Minutes east of UTC at that instant, so daylight saving is included. Minute precision is enough: no zone has an offset in seconds today.
export function utcOffsetMinutes(at: number, timeZone: string): number {
  const { date, hour, minute } = localTime(at, timeZone)
  const [year, month, day] = date.split('-').map(Number)
  return (Date.UTC(year, month - 1, day, hour, minute) - Math.floor(at / 60000) * 60000) / 60000
}

export const NIGHT_STARTS = 18
export const NIGHT_ENDS = 6

export const isNightHour = (hour: number) => hour >= NIGHT_STARTS || hour < NIGHT_ENDS

export function nightOf(time: LocalTime): string | null {
  if (time.hour >= NIGHT_STARTS) return time.date
  if (time.hour < NIGHT_ENDS) return dayBefore(time.date)
  return null
}

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })

export const longMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

export function dayText(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return date.format(Date.UTC(year, month - 1, day))
}

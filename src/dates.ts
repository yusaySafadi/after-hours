const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })

export function dayText(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return date.format(Date.UTC(year, month - 1, day))
}

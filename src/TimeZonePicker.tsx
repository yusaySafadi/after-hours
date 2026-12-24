export const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = Intl.supportedValuesOf('timeZone')
for (const zone of ['UTC', browserZone]) if (!zones.includes(zone)) zones.unshift(zone)

type Props = { timeZone: string; onChange: (timeZone: string) => void }

export function TimeZonePicker({ timeZone, onChange }: Props) {
  return (
    <>
      <p className="zone">
        <label htmlFor="zone">Time zone for dates and times</label>
        <select id="zone" value={timeZone} onChange={(event) => onChange(event.target.value)}>
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </p>
      <p className="note">Hours and dates follow this time zone, with daylight saving applied to each message. A night runs from 18:00 to 06:00 and belongs to the evening it starts.</p>
    </>
  )
}

import { useState } from 'react'
import { legendSteps, rampStep, WEEKDAYS, type Week } from './core/analyze'
import { formatCount, legendRange, weekCellLabel, weekNote, WEEK_INTRO, WEEK_NONE, WEEK_TITLE, WEEK_TO_HEATMAP, WEEK_TO_TABLE } from './core/copy'

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const hourText = (hour: number) => String(hour).padStart(2, '0')

export function Heatmap({ week, timeZone }: { week: Week; timeZone: string }) {
  const [asTable, setAsTable] = useState(false)

  return (
    <section className="week" aria-labelledby="week-title">
      <h2 id="week-title">{WEEK_TITLE}</h2>
      <p className="note">{WEEK_INTRO}</p>
      <p className="note" data-testid="week-note">
        {weekNote(timeZone)}
      </p>
      <button type="button" className="choice quiet" onClick={() => setAsTable(!asTable)}>
        {asTable ? WEEK_TO_HEATMAP : WEEK_TO_TABLE}
      </button>
      {asTable ? <WeekTable week={week} /> : <WeekGrid week={week} />}
    </section>
  )
}

function WeekGrid({ week }: { week: Week }) {
  return (
    <>
      <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable week view">
        <div className="grid" role="group" aria-label="Messages by weekday and hour" data-testid="heatmap">
          <span />
          {HOURS.map((hour) => (
            <span key={hour} className="hour" aria-hidden="true">
              {hour % 3 === 0 ? hourText(hour) : ''}
            </span>
          ))}
          {week.cells.map((row, day) => (
            <Row key={WEEKDAYS[day]} day={day} row={row} max={week.max} />
          ))}
        </div>
      </div>
      <Legend max={week.max} />
    </>
  )
}

function Row({ day, row, max }: { day: number; row: number[]; max: number }) {
  return (
    <>
      <span className="day" aria-hidden="true">
        {WEEKDAYS[day].slice(0, 3)}
      </span>
      {row.map((count, hour) => (
        <span
          key={hour}
          role="img"
          aria-label={weekCellLabel(WEEKDAYS[day], hour, count)}
          className={`cell step-${rampStep(count, max)}`}
          data-testid="cell"
        />
      ))}
    </>
  )
}

function Legend({ max }: { max: number }) {
  return (
    <ul className="legend" aria-label="Colour steps" data-testid="legend">
      <li>
        <span className="cell step-0" aria-hidden="true" />
        {WEEK_NONE}
      </li>
      {legendSteps(max).map(({ step, from, to }) => (
        <li key={step}>
          <span className={`cell step-${step}`} aria-hidden="true" />
          {legendRange(from, to)}
        </li>
      ))}
    </ul>
  )
}

function WeekTable({ week }: { week: Week }) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable week view">
      <table className="week-table" data-testid="week-table">
        <caption className="sr-only">Messages by weekday and hour</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Weekday</span>
            </th>
            {HOURS.map((hour) => (
              <th key={hour} scope="col">
                {hourText(hour)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {week.cells.map((row, day) => (
            <tr key={WEEKDAYS[day]}>
              <th scope="row">{WEEKDAYS[day]}</th>
              {row.map((count, hour) => (
                <td key={hour}>{formatCount(count)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

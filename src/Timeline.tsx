import { useState } from 'react'
import { TIMELINE_NOTE, TIMELINE_STATE_TEXT, TIMELINE_TITLE, TIMELINE_TO_CHART, TIMELINE_TO_TABLE, timelineCountText } from './core/copy'
import type { TimelineMonth } from './core/timeline'

const longMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })

function at(month: string) {
  const [year, number] = month.split('-').map(Number)
  return Date.UTC(year, number - 1, 1)
}

function describe({ month, count, state }: TimelineMonth) {
  const name = longMonth.format(at(month))
  return state === 'outside' ? `${name}: ${TIMELINE_STATE_TEXT.outside}` : `${name}: ${timelineCountText(count)}, ${TIMELINE_STATE_TEXT[state]}`
}

export function Timeline({ months }: { months: TimelineMonth[] }) {
  const [asTable, setAsTable] = useState(false)
  if (months.length === 0) return null

  return (
    <section className="timeline" aria-labelledby="timeline-title">
      <h2 id="timeline-title">{TIMELINE_TITLE}</h2>
      <p className="note">{TIMELINE_NOTE}</p>
      <button type="button" className="choice quiet" onClick={() => setAsTable(!asTable)}>
        {asTable ? TIMELINE_TO_CHART : TIMELINE_TO_TABLE}
      </button>
      {asTable ? <MonthTable months={months} /> : <MonthBars months={months} />}
    </section>
  )
}

function MonthBars({ months }: { months: TimelineMonth[] }) {
  const busiest = Math.max(1, ...months.map((m) => m.count))
  return (
    <>
      <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable month view">
        <ul className="timeline-bars" data-testid="timeline">
          {months.map((m, i) => {
            const showYear = i === 0 || m.month.endsWith('-01')
            return (
              <li key={m.month} className={`month ${m.state}`} data-testid="month">
                <span className="sr-only">{describe(m)}</span>
                <span className="count" aria-hidden="true">
                  {m.state === 'outside' ? '' : m.count.toLocaleString('en-GB')}
                </span>
                <span className="well" aria-hidden="true">
                  {m.state === 'outside' ? <span className="hatch" /> : <span className="bar" style={{ height: `${(m.count / busiest) * 100}%` }} />}
                </span>
                <span className="name" aria-hidden="true">
                  {shortMonth.format(at(m.month))}
                </span>
                <span className="year" aria-hidden="true">
                  {showYear ? m.month.slice(0, 4) : ''}
                </span>
                <span className="flag" aria-hidden="true">
                  {m.state === 'partial' ? 'partial' : ''}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <ul className="legend" aria-label="Month marks">
        <li>
          <span className="key hatch" aria-hidden="true" />
          Outside the chat report: unknown
        </li>
        <li>
          <span className="key zero" aria-hidden="true" />
          Inside it with no messages: zero
        </li>
        <li>
          <span className="key part" aria-hidden="true" />
          Partial month
        </li>
      </ul>
    </>
  )
}

function MonthTable({ months }: { months: TimelineMonth[] }) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable month view">
      <table className="week-table" data-testid="timeline-table">
        <caption className="sr-only">Messages sent in each month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Messages sent</th>
            <th scope="col">In the export</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <th scope="row">{longMonth.format(at(m.month))}</th>
              <td>{m.state === 'outside' ? 'Unknown' : m.count.toLocaleString('en-GB')}</td>
              <td>{TIMELINE_STATE_TEXT[m.state]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

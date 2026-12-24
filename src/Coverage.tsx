import type { Analysis, CoverageRow } from './core/analyze'
import { COVERAGE_STATE_TEXT, COVERAGE_TITLE, coverageDates, historyStartsText, PANEL_ITEMS, PANEL_TITLE } from './core/copy'
import { COVERAGE_METHOD } from './core/methods'
import { dayText } from './dates'
import { Method } from './Method'

export function Coverage({ result }: { result: Analysis }) {
  return (
    <>
      <section className="coverage" aria-labelledby="coverage-title">
        <h2 id="coverage-title">{COVERAGE_TITLE}</h2>
        <ul>
          {result.coverage.map((row) => (
            <li key={row.report}>
              <span className="what">{row.label}</span>
              <span className="when">{coverageText(row)}</span>
            </li>
          ))}
        </ul>
        {result.firstDate !== null && <p className="note">{historyStartsText(dayText(result.firstDate))}</p>}
        <Method lines={COVERAGE_METHOD} />
      </section>
      <section className="coverage" aria-labelledby="panel-title">
        <h2 id="panel-title">{PANEL_TITLE}</h2>
        <ul className="panel">
          {PANEL_ITEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </>
  )
}

function coverageText({ state, firstDate, lastDate }: CoverageRow) {
  if (state !== 'read') return COVERAGE_STATE_TEXT[state]
  if (firstDate === null || lastDate === null) return COVERAGE_STATE_TEXT.empty
  return coverageDates(dayText(firstDate), dayText(lastDate))
}

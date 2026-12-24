import { useEffect, useRef, useState } from 'react'
import { problemText, type Analysis, type CoverageRow } from './core/analyze'
import { COVERAGE_STATE_TEXT, COVERAGE_TITLE, coverageDates, historyStartsText, PANEL_ITEMS, PANEL_TITLE } from './core/copy'
import type { WorkerRequest, WorkerResponse } from './worker'
import { CheckPage, Commit } from './CheckPage'

type View = { name: 'landing' } | { name: 'loading'; demo: boolean } | { name: 'result'; result: Analysis; demo: boolean } | { name: 'error'; message: string }

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = Intl.supportedValuesOf('timeZone')
for (const zone of ['UTC', browserZone]) if (!zones.includes(zone)) zones.unshift(zone)

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' })
  const [onCheck, setOnCheck] = useState(() => location.hash === '#check')
  const [timeZone, setTimeZone] = useState(browserZone)
  const worker = useRef<Worker | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    const sync = () => setOnCheck(location.hash === '#check')
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) firstRender.current = false
    else heading.current?.focus()
  }, [view.name, onCheck])

  function stopWorker() {
    worker.current?.terminate()
    worker.current = null
  }

  function start(request: WorkerRequest, demo: boolean) {
    stopWorker()
    setView({ name: 'loading', demo })
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      if (response.kind === 'done') setView({ name: 'result', result: response.result, demo })
      else {
        setView({ name: 'error', message: response.message })
        stopWorker()
      }
    }
    w.onerror = () => {
      setView({ name: 'error', message: 'The import could not start in this browser.' })
      stopWorker()
    }
    w.postMessage(request)
  }

  function chosen(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    if (files.length > 0) start({ kind: 'files', files, timeZone }, false)
  }

  function chooseZone(event: React.ChangeEvent<HTMLSelectElement>) {
    setTimeZone(event.target.value)
    worker.current?.postMessage({ kind: 'zone', timeZone: event.target.value } satisfies WorkerRequest)
  }

  function clearAndClose() {
    stopWorker()
    if (picker.current) picker.current.value = ''
    setTimeZone(browserZone)
    setView({ name: 'landing' })
  }

  const isDemo = (view.name === 'result' || view.name === 'loading') && view.demo

  return (
    <div className="page">
      <header className="top">
        <span className="wordmark">After Hours</span>
        {isDemo && <span className="badge">Made-up data</span>}
      </header>

      <input
        ref={picker}
        type="file"
        hidden
        tabIndex={-1}
        data-testid="export-folder"
        onChange={chosen}
        {...{ webkitdirectory: '' }}
      />

      <main className="main">
        {onCheck && <CheckPage ref={heading} />}

        {!onCheck && view.name === 'landing' && (
          <section aria-labelledby="title">
            <h1 id="title" ref={heading} tabIndex={-1}>
              Look back at your own nights
            </h1>
            <p className="lede">
              After Hours opens your Grindr data export right here in your browser, so you can explore it. Your export never leaves this
              page and nothing is saved.
            </p>
            <div className="choices">
              <button type="button" className="choice" aria-describedby="open-note" onClick={() => picker.current?.click()}>
                Open your export
              </button>
              <button type="button" className="choice" onClick={() => start({ kind: 'demo', timeZone }, true)}>
                Try with made-up data
              </button>
            </div>
            <p className="note" id="open-note">
              Choose the folder you extracted from your Grindr export. Your browser may say it will upload the files. It only lets this page read them, and nothing is sent anywhere.
            </p>
            <p className="note">
              <a href="#check">Check it yourself</a>: see for yourself that nothing leaves your browser.
            </p>
            <p className="note">Not affiliated with Grindr.</p>
          </section>
        )}

        {!onCheck && view.name === 'loading' && (
          <section aria-labelledby="title">
            <h1 id="title" ref={heading} tabIndex={-1}>
              Counting your nights
            </h1>
            <p role="status" className="lede">
              {view.demo ? 'Reading the made-up export.' : 'Reading your export.'}
            </p>
          </section>
        )}

        {!onCheck && view.name === 'result' && (
          <section aria-labelledby="title">
            <h1 id="title" ref={heading} tabIndex={-1} className="sr-only">
              {view.demo ? 'Your made-up export' : 'Your export'}
            </h1>
            <p className="number">{view.result.totalMessages.toLocaleString('en-GB')}</p>
            <p className="lede">messages sent{rangeText(view.result)}</p>
            <p className="note">
              Counted from the chat report, in {view.result.conversationCount.toLocaleString('en-GB')} conversations. A duplicate record
              counts once.
            </p>
            {view.result.unknownTypeCount > 0 && (
              <p className="note">
                {view.result.unknownTypeCount.toLocaleString('en-GB')} of them have no message type in the export. They are counted as unknown
                type.
              </p>
            )}
            {view.result.problems.length > 0 && (
              <div className="problems">
                <h2>Skipped while reading</h2>
                <ul>
                  {view.result.problems.map((problem) => (
                    <li key={`${problem.report}-${problem.reason}`}>{problemText(problem)}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="zone">
              <label htmlFor="zone">Time zone for dates and times</label>
              <select id="zone" value={timeZone} onChange={chooseZone}>
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </p>
            <p className="note">Hours and dates follow this time zone, with daylight saving applied to each message. A night runs from 18:00 to 06:00 and belongs to the evening it starts.</p>
            <section className="coverage" aria-labelledby="coverage-title">
              <h2 id="coverage-title">{COVERAGE_TITLE}</h2>
              <ul>
                {view.result.coverage.map((row) => (
                  <li key={row.report}>
                    <span className="what">{row.label}</span>
                    <span className="when">{coverageText(row)}</span>
                  </li>
                ))}
              </ul>
              {view.result.firstDate !== null && <p className="note">{historyStartsText(dayText(view.result.firstDate))}</p>}
            </section>
            <section className="coverage" aria-labelledby="panel-title">
              <h2 id="panel-title">{PANEL_TITLE}</h2>
              <ul className="panel">
                {PANEL_ITEMS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <button type="button" className="choice quiet" onClick={clearAndClose}>
              Clear and close
            </button>
          </section>
        )}

        {!onCheck && view.name === 'error' && (
          <section aria-labelledby="title">
            <h1 id="title" ref={heading} tabIndex={-1}>
              That did not work
            </h1>
            <p className="lede" role="alert">
              {view.message}
            </p>
            <button type="button" className="choice" onClick={clearAndClose}>
              Back to the start
            </button>
          </section>
        )}
      </main>

      <footer className="foot">
        <span>Open source under AGPL-3.0.</span>{' '}
        {__COMMIT__ === 'dev' ? (
          <Commit testId="commit" />
        ) : (
          <span>
            Built from commit <Commit testId="commit" />
          </span>
        )}{' '}
        <a href="#check">Check it yourself</a>
      </footer>
    </div>
  )
}

function dayText(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return date.format(Date.UTC(year, month - 1, day))
}

function rangeText({ firstDate, lastDate }: Analysis) {
  if (firstDate === null || lastDate === null) return ''
  return ` between ${dayText(firstDate)} and ${dayText(lastDate)}`
}

function coverageText({ state, firstDate, lastDate }: CoverageRow) {
  if (state !== 'read') return COVERAGE_STATE_TEXT[state]
  if (firstDate === null || lastDate === null) return COVERAGE_STATE_TEXT.empty
  return coverageDates(dayText(firstDate), dayText(lastDate))
}

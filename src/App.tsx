import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Analysis, WeekCell } from './core/analyze'
import type { WorkerRequest, WorkerResponse } from './worker'
import { CheckPage, Commit } from './CheckPage'
import { Landing } from './Landing'
import { Result } from './Result'
import { browserZone } from './TimeZonePicker'

type View = { name: 'landing' } | { name: 'loading'; demo: boolean } | { name: 'result'; result: Analysis; demo: boolean } | { name: 'error'; message: string }

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' })
  const [onCheck, setOnCheck] = useState(() => location.hash === '#check')
  const [timeZone, setTimeZone] = useState(browserZone)
  const [cell, setCell] = useState<WeekCell | null>(null)
  const requested = useRef<WeekCell | null>(null)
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
  useLayoutEffect(() => {
    if (firstRender.current) firstRender.current = false
    else heading.current?.focus()
  }, [view.name, onCheck])

  function stopWorker() {
    worker.current?.terminate()
    worker.current = null
  }

  function start(request: WorkerRequest, demo: boolean) {
    stopWorker()
    requested.current = null
    setCell(null)
    setView({ name: 'loading', demo })
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      if (response.kind === 'done') {
        const asked = requested.current
        const answered = response.result.hourCell
        if (asked?.row !== answered?.row || asked?.hour !== answered?.hour) return
        setView({ name: 'result', result: response.result, demo })
      } else {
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

  function chooseZone(zone: string) {
    setTimeZone(zone)
    worker.current?.postMessage({ kind: 'zone', timeZone: zone, cell } satisfies WorkerRequest)
  }

  function chooseCell(next: WeekCell | null) {
    requested.current = next
    setCell(next)
    worker.current?.postMessage({ kind: 'cell', timeZone, cell: next } satisfies WorkerRequest)
  }

  function clearAndClose() {
    stopWorker()
    requested.current = null
    setCell(null)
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
          <Landing heading={heading} onOpen={() => picker.current?.click()} onDemo={() => start({ kind: 'demo', timeZone }, true)} />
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
          <Result heading={heading} result={view.result} demo={view.demo} timeZone={timeZone} onZone={chooseZone} cell={cell} onCell={chooseCell} onClear={clearAndClose} />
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
        )}
        .{' '}
        <a href="#check">Check it yourself</a>
      </footer>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import type { Analysis } from './core/analyze'
import type { WorkerRequest, WorkerResponse } from './worker'
import { CheckPage, Commit } from './CheckPage'

type View = { name: 'landing' } | { name: 'loading' } | { name: 'demo'; result: Analysis } | { name: 'error'; message: string }

const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' })
  const [onCheck, setOnCheck] = useState(() => location.hash === '#check')
  const worker = useRef<Worker | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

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

  function tryDemo() {
    stopWorker()
    setView({ name: 'loading' })
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      setView(response.kind === 'done' ? { name: 'demo', result: response.result } : { name: 'error', message: response.message })
      stopWorker()
    }
    w.onerror = () => {
      setView({ name: 'error', message: 'The demo could not start in this browser.' })
      stopWorker()
    }
    w.postMessage({ kind: 'demo' } satisfies WorkerRequest)
  }

  function clearAndClose() {
    stopWorker()
    setView({ name: 'landing' })
  }

  const isDemo = view.name === 'demo'

  return (
    <div className="page">
      <header className="top">
        <span className="wordmark">After Hours</span>
        {isDemo && <span className="badge">Made-up data</span>}
      </header>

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
              <button type="button" className="choice" aria-disabled="true" aria-describedby="open-note">
                Open your export
              </button>
              <button type="button" className="choice" onClick={tryDemo}>
                Try with made-up data
              </button>
            </div>
            <p className="note" id="open-note">
              Opening your own export is not ready yet. The made-up data shows what it will look like.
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
              Reading the made-up export.
            </p>
          </section>
        )}

        {!onCheck && view.name === 'demo' && (
          <section aria-labelledby="title">
            <h1 id="title" ref={heading} tabIndex={-1} className="sr-only">
              Your made-up export
            </h1>
            <p className="number">{view.result.totalMessages.toLocaleString('en-GB')}</p>
            <p className="lede">messages sent{rangeText(view.result)}</p>
            <p className="note">Counted from the chat report. A duplicate record counts once.</p>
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

function rangeText({ firstAt, lastAt }: Analysis) {
  if (firstAt === null || lastAt === null) return ''
  return ` between ${date.format(firstAt)} and ${date.format(lastAt)}`
}

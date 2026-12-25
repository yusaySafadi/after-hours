import { useEffect, useState, type FormEvent, type Ref } from 'react'
import type { Skyline as SkylineData } from './core/skyline'
import { GUIDE_HASH, GUIDE_LINK } from './core/copy'
import { Skyline } from './Skyline'
import { startWorker } from './startWorker'
import type { WorkerRequest, WorkerResponse } from './worker'

type Props = {
  hidden: boolean
  timeZone: string
  onExplore: (weekStart: string) => void
  heading: Ref<HTMLHeadingElement>
  passwordField: Ref<HTMLInputElement>
  zipName: string | null
  password: string
  notice: string | null
  noticeKey: number
  busy: boolean
  busyStep: string | null
  reading: string | null
  onOpen: () => void
  onDemo: () => void
  onPickZip: () => void
  onPassword: (value: string) => void
  onOpenZip: () => void
}

export function Landing({ hidden, timeZone, onExplore, heading, passwordField, zipName, password, notice, noticeKey, busy, busyStep, reading, onOpen, onDemo, onPickZip, onPassword, onOpenZip }: Props) {
  function submit(event: FormEvent) {
    event.preventDefault()
    if (zipName && !busy) onOpenZip()
  }

  // Counted in a worker like every other analysis, so it never holds up the headline. The worker lives only for this one answer.
  const [skyline, setSkyline] = useState<SkylineData | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    let worker: Worker
    try {
      worker = startWorker()
    } catch {
      setUnavailable(true)
      return
    }
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.kind === 'skyline') setSkyline(event.data.skyline)
      else setUnavailable(true)
      worker.terminate()
    }
    worker.onerror = () => {
      setUnavailable(true)
      worker.terminate()
    }
    worker.postMessage({ kind: 'skyline', timeZone } satisfies WorkerRequest)
    return () => worker.terminate()
  }, [timeZone])

  return (
    <section aria-labelledby="title" className="landing" hidden={hidden}>
      <div className="landing-copy">
        <h1 id="title" ref={heading} tabIndex={-1}>
          Every night on Grindr leaves a skyline
        </h1>
        <p className="lede">Explore your own messages, discover patterns and revisit your conversations. Everything stays in your browser.</p>
        <p className="note">Not affiliated with Grindr.</p>
      </div>

      <div className="landing-actions">
      <div className="choices">
        <button type="button" className="choice primary" aria-describedby="open-note" onClick={onOpen}>
          Open your export
        </button>
        <button type="button" className="choice" onClick={onDemo}>
          Explore the demo
        </button>
      </div>
      <p className="note guide-link">
        <a href={GUIDE_HASH}>{GUIDE_LINK}</a>
      </p>
      <p className="step reading" role="status" data-testid="reading-step">
        {reading ?? ''}
      </p>
      <p className="note privacy">
        Processed locally. Nothing uploaded or stored. <a href="#check">How privacy works</a>
      </p>

      <details className="zipform" open={zipName ? true : undefined}>
      <summary>Open a ZIP file or get folder help</summary>
      <p className="note" id="open-note">
        Choose the folder you extracted from your Grindr export. Your browser may say it will upload the files. It only lets this page read them, and nothing is sent anywhere.
      </p>
      <form aria-label="Open the zip" onSubmit={submit}>
        <p className="note">
          Choose the zip you downloaded from Grindr and type its password. Only the reports are read. Photos and videos inside the zip are never opened, and the password stays in this page.
        </p>
        <div className="choices">
          <button type="button" className="choice" onClick={onPickZip}>
            {zipName ? 'Choose a different zip' : 'Choose the zip'}
          </button>
        </div>
        <p className="note" data-testid="zip-name">
          {zipName ? `Chosen: ${zipName}` : 'No zip chosen yet.'}
        </p>
        <label className="field" htmlFor="zip-password">
          Zip password
          <input
            id="zip-password"
            ref={passwordField}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={password}
            aria-describedby={notice ? 'zip-notice' : undefined}
            aria-invalid={notice ? true : undefined}
            onChange={(event) => onPassword(event.target.value)}
          />
        </label>
        <div className="choices">
          <button type="submit" className="choice" aria-disabled={!zipName} aria-busy={busy || undefined}>
            Open the zip
          </button>
        </div>
        <div className="zip-message">
          <p className="notice" id="zip-notice" role="alert" key={noticeKey}>
            {busyStep ? '' : (notice ?? '')}
          </p>
          <p className="step" role="status" data-testid="zip-step">
            {busyStep ?? ''}
          </p>
        </div>
      </form>
      </details>
      </div>

      <div className="landing-preview">
        {skyline ? (
          <Skyline skyline={skyline} onExplore={onExplore} />
        ) : unavailable ? (
          <p className="note">The skyline preview is not available in this browser.</p>
        ) : (
          <div className="skyline-pending" aria-hidden="true" />
        )}
      </div>
    </section>
  )
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePhone } from './usePhone'
import { STEP, type Analysis, type WeekCell } from './core/analyze'
import type { ConversationDetail } from './core/detail'
import type { RevealedText } from './core/reveal'
import type { WorkerRequest, WorkerResponse } from './worker'
import { CheckPage, Commit } from './CheckPage'
import { Intro, introSeen } from './Intro'
import { Landing } from './Landing'
import { METHODS_HASH, METHODS_LINK, METHODS_PAGE_TITLE } from './core/methods'
import { MethodsPage } from './MethodsPage'
import { GuidePage } from './GuidePage'
import { CHECK_TITLE, ERROR_TITLE, GUIDE_HASH, GUIDE_TITLE, INTRO_TITLE, RESULT_DEMO_TITLE, RESULT_TITLE, screenTitle, SKIP_LINK } from './core/copy'
import { introFacts } from './core/intro'
import { Result } from './Result'
import { startWorker } from './startWorker'
import { browserZone } from './TimeZonePicker'

type Page = 'check' | 'methods' | 'guide' | null

const pageOf = (hash: string): Page => (hash === '#check' ? 'check' : hash === METHODS_HASH ? 'methods' : hash === GUIDE_HASH ? 'guide' : null)

// These pages sit on top of the app, which stays mounted behind them.
const covers = (page: Page) => page === 'methods' || page === 'guide'

type View = { name: 'landing' } | { name: 'intro' | 'result'; result: Analysis; demo: boolean } | { name: 'error'; message: string }

export function App() {
  const [view, setView] = useState<View>({ name: 'landing' })
  const [page, setPage] = useState(() => pageOf(location.hash))
  const onCheck = page === 'check'
  const onMethods = page === 'methods'
  const onGuide = page === 'guide'
  const onCovering = covers(page)
  const pageRef = useRef(page)
  const savedScroll = useRef(0)
  const coveringScroll = useRef<Record<string, number>>({})
  const entryId = useRef<string | null>(null)
  const restoreScroll = useRef(0)
  const savedView = useRef(view)
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const clickedLink = useRef(false)

  // When a link in the app made this history entry, going back steps the history instead of adding an entry, so the browser's own Back button does not lead to Methods again. An entry reached any other way has no mark, and the link goes to the start.
  function leaveMethods(event: React.MouseEvent) {
    if (!history.state?.fromApp || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    history.back()
  }
  const [timeZone, setTimeZone] = useState(browserZone)
  const [cell, setCell] = useState<WeekCell | null>(null)
  const [focusWeek, setFocusWeek] = useState<string | null>(null)
  const requested = useRef<WeekCell | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const [detail, setDetail] = useState<ConversationDetail | null>(null)
  const openedRef = useRef<number | null>(null)
  const [texts, setTexts] = useState<RevealedText[] | null>(null)
  const [showText, setShowText] = useState(false)
  const showTextRef = useRef(false)
  const worker = useRef<Worker | null>(null)
  const pushed = useRef(false)
  const importId = useRef(crypto.randomUUID())
  const openRef = useRef<(key: number) => void>(() => {})
  const heading = useRef<HTMLHeadingElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const zipPicker = useRef<HTMLInputElement>(null)
  const passwordField = useRef<HTMLInputElement>(null)
  const [zip, setZip] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [zipStep, setZipStep] = useState<string | null>(null)
  const [zipBusy, setZipBusy] = useState(false)
  const [reading, setReading] = useState<string | null>(null)
  const [noticeKey, setNoticeKey] = useState(0)
  const stepTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function stopZipBusy() {
    if (stepTimer.current) clearTimeout(stepTimer.current)
    stepTimer.current = null
    setZipBusy(false)
    setZipStep(null)
    setReading(null)
  }

  useEffect(() => () => worker.current?.terminate(), [])
  useEffect(() => {
    const sync = () => {
      const next = pageOf(location.hash)
      // The Explorer stays mounted behind the Methods page, so this is the only thing Back has to put back.
      // Each history entry keeps its own position, because the same page can be open in several entries.
      if (entryId.current) coveringScroll.current[entryId.current] = scrollY
      let id: string | null = covers(next) ? (history.state?.coverId ?? null) : null
      if (covers(next) && !id) {
        id = crypto.randomUUID()
        history.replaceState({ ...history.state, coverId: id }, '')
      }
      entryId.current = id
      restoreScroll.current = id ? (coveringScroll.current[id] ?? 0) : 0
      // The landing page is only on screen when no page is open, so only a visit from there has its position to keep.
      if (pageRef.current === null && next !== null) savedScroll.current = scrollY
      if (covers(next)) {
        if (clickedLink.current && next !== pageRef.current) history.replaceState({ ...history.state, fromApp: true }, '')
      }
      clickedLink.current = false
      const samePage = next === pageRef.current
      pageRef.current = next
      setPage(next)
      // Jumping several entries at once can land on the same page, which does not render again.
      if (samePage && covers(next)) scrollTo(0, restoreScroll.current)
    }
    // A jump between two entries of the same page fires popstate only.
    const onHistory = () => {
      if (pageOf(location.hash) === pageRef.current && (history.state?.coverId ?? null) === entryId.current) return
      sync()
    }
    const back = () => {
      const key = history.state?.conversation
      if (typeof key === 'number' && history.state.importId === importId.current) {
        pushed.current = true
        if (openedRef.current !== key) openRef.current(key)
      } else if (pushed.current && !covers(pageRef.current) && !covers(pageOf(location.hash))) {
        // The Explorer stays mounted behind the Methods page, so going there or coming back by its link keeps the conversation.
        pushed.current = false
        closeConversation()
      }
    }
    // A reload keeps the history state of the entry it was on, which no longer matches anything on screen.
    history.replaceState(null, '')
    if (covers(pageRef.current)) {
      entryId.current = crypto.randomUUID()
      history.replaceState({ coverId: entryId.current }, '')
    }
    // The conversation entry is pushed after the page has scrolled to the top, so the browser would restore that top position on Back.
    history.scrollRestoration = 'manual'
    const click = (event: MouseEvent) => {
      // A click that opens another tab or window does not change this page's history.
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest(`a[href="${METHODS_HASH}"], a[href="${GUIDE_HASH}"]`)) clickedLink.current = true
    }
    // back must run first: its guard needs to see the page being left.
    addEventListener('popstate', back)
    addEventListener('hashchange', onHistory)
    addEventListener('popstate', onHistory)
    document.addEventListener('click', click, true)
    return () => {
      removeEventListener('hashchange', onHistory)
      removeEventListener('popstate', onHistory)
      removeEventListener('popstate', back)
      document.removeEventListener('click', click, true)
    }
  }, [])
  // On a phone a conversation is its own screen, so the browser's back button has to leave it. This also covers a screen that turns narrow while a conversation is open.
  const phone = usePhone()
  useEffect(() => {
    if (opened === null || pageOf(location.hash) !== null) return
    const state = { conversation: opened, importId: importId.current }
    if (pushed.current) history.replaceState(state, '')
    else if (phone) {
      pushed.current = true
      history.pushState(state, '')
    }
  }, [phone, opened, page])
  const firstRender = useRef(true)
  const previousPage = useRef(page)
  useLayoutEffect(() => {
    const from = previousPage.current
    previousPage.current = page
    if (firstRender.current) firstRender.current = false
    else if (page === from) {
      // The view behind the Methods page can change when an import finishes, and that must not move the person.
      if (!covers(page)) heading.current?.focus()
    } else if (covers(page)) {
      if (from === null) savedView.current = view
      pageHeading.current?.focus({ preventScroll: true })
      // Back or Forward to an entry puts the person where they were reading, and a new entry starts at the top.
      scrollTo(0, restoreScroll.current)
    } else if (page === 'check') {
      if (from === null) savedView.current = view
      // A page opens at its top, whatever position the page before it was left at.
      scrollTo(0, 0)
      heading.current?.focus({ preventScroll: true })
    } else if (covers(from) || from === 'check') {
      heading.current?.focus({ preventScroll: true })
      scrollTo(0, view === savedView.current ? savedScroll.current : 0)
    } else heading.current?.focus()
  }, [view.name, page])

  useEffect(() => {
    if (view.name === 'landing' && notice) passwordField.current?.focus()
  }, [view.name, notice, noticeKey])

  function stopWorker() {
    worker.current?.terminate()
    worker.current = null
  }

  function start(request: WorkerRequest, demo: boolean, withIntro = true) {
    stopWorker()
    stopZipBusy()
    requested.current = null
    importId.current = crypto.randomUUID()
    setCell(null)
    setFocusWeek(null)
    closeConversation()
    // A zip stays on the landing page until its password is confirmed, so a wrong password does not redraw the page.
    // Steps only show after a short wait, because a wrong password is usually known before anyone could read them.
    let onLanding = request.kind === 'zip'
    let latestStep: string = STEP.opening
    let stepsShown = false
    if (onLanding) {
      setZipBusy(true)
      stepTimer.current = setTimeout(() => {
        stepsShown = true
        setZipStep(latestStep)
      }, 400)
    } else {
      setNotice(null)
      setReading(demo ? 'Reading the made-up export.' : 'Reading your export.')
    }
    const w = startWorker()
    worker.current = w
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data
      if (response.kind === 'step') {
        if (onLanding && (response.step === STEP.opening || response.step === STEP.password)) {
          latestStep = response.step
          if (stepsShown) setZipStep(response.step)
        } else {
          onLanding = false
          if (stepTimer.current) clearTimeout(stepTimer.current)
          stepTimer.current = null
          setZipStep(null)
          setNotice(null)
          setReading(response.step)
        }
        return
      }
      if (response.kind === 'conversation') {
        if (response.key === openedRef.current) setDetail(response.detail)
        return
      }
      if (response.kind === 'text') {
        if (response.key === openedRef.current && showTextRef.current) setTexts(response.texts)
        return
      }
      if (response.kind === 'skyline') return
      stopZipBusy()
      if (response.kind === 'done') {
        const asked = requested.current
        const answered = response.result.hourCell
        if (asked?.row !== answered?.row || asked?.hour !== answered?.hour) return
        setPassword('')
        setNotice(null)
        const first = withIntro && !introSeen() && introFacts(response.result)
        setView({ name: first ? 'intro' : 'result', result: response.result, demo })
      } else if (response.wrongPassword) {
        setPassword('')
        setNotice(response.message)
        setNoticeKey((key) => key + 1)
        stopWorker()
      } else {
        setNotice(null)
        setPassword('')
        closeConversation()
        setView({ name: 'error', message: response.message })
        stopWorker()
      }
    }
    w.onerror = () => {
      stopZipBusy()
      closeConversation()
      setView({ name: 'error', message: 'The import could not start in this browser.' })
      stopWorker()
    }
    w.postMessage(request)
  }

  function chosen(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    if (files.length > 0) start({ kind: 'files', files, timeZone }, false)
  }

  function zipChosen(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) {
      if (zipBusy || reading) {
        stopWorker()
        stopZipBusy()
      }
      setZip(file)
      setNotice(null)
    }
  }

  function openZip() {
    if (zip) start({ kind: 'zip', file: zip, password, timeZone }, false)
  }

  function chooseZone(zone: string) {
    setTimeZone(zone)
    worker.current?.postMessage({ kind: 'zone', timeZone: zone, cell } satisfies WorkerRequest)
    if (openedRef.current !== null) worker.current?.postMessage({ kind: 'open', key: openedRef.current, timeZone: zone } satisfies WorkerRequest)
  }

  function closeConversation() {
    if (pushed.current) {
      pushed.current = false
      history.replaceState(null, '')
    }
    openedRef.current = null
    setOpened(null)
    setDetail(null)
    chooseShowText(false)
  }

  function chooseShowText(on: boolean) {
    showTextRef.current = on
    setShowText(on)
    setTexts(null)
    if (on && openedRef.current !== null) worker.current?.postMessage({ kind: 'reveal', key: openedRef.current } satisfies WorkerRequest)
  }

  function openConversation(key: number) {
    openedRef.current = key
    setOpened(key)
    setDetail(null)
    chooseShowText(false)
    worker.current?.postMessage({ kind: 'open', key, timeZone } satisfies WorkerRequest)
  }

  openRef.current = openConversation

  function leaveConversation() {
    if (pushed.current) history.back()
    else closeConversation()
  }

  function chooseCell(next: WeekCell | null) {
    requested.current = next
    setCell(next)
    worker.current?.postMessage({ kind: 'cell', timeZone, cell: next } satisfies WorkerRequest)
  }

  function clearAndClose() {
    stopWorker()
    requested.current = null
    importId.current = crypto.randomUUID()
    setCell(null)
    setFocusWeek(null)
    closeConversation()
    if (picker.current) picker.current.value = ''
    if (zipPicker.current) zipPicker.current.value = ''
    setZip(null)
    setPassword('')
    setNotice(null)
    stopZipBusy()
    setTimeZone(browserZone)
    setView({ name: 'landing' })
  }

  const isDemo = (view.name === 'result' || view.name === 'intro') && view.demo

  const screen =
    page === 'check' ? CHECK_TITLE : page === 'methods' ? METHODS_PAGE_TITLE : page === 'guide' ? GUIDE_TITLE : view.name === 'intro' ? INTRO_TITLE : view.name === 'result' ? (view.demo ? RESULT_DEMO_TITLE : RESULT_TITLE) : view.name === 'error' ? ERROR_TITLE : null
  useEffect(() => {
    document.title = screenTitle(screen)
  }, [screen])

  const main = useRef<HTMLElement>(null)
  // A link to #main would change the hash, which is how this app tells its pages apart.
  const skip = (event: React.MouseEvent) => {
    event.preventDefault()
    main.current?.focus()
  }

  function exploreWeek(weekStart: string) {
    start({ kind: 'demo', timeZone }, true, false)
    setFocusWeek(weekStart)
  }

  return (
    <div className="page">
      <a className="skip" href="#main" onClick={skip}>
        {SKIP_LINK}
      </a>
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

      <input
        ref={zipPicker}
        type="file"
        accept=".zip,application/zip"
        hidden
        tabIndex={-1}
        data-testid="export-zip"
        onChange={zipChosen}
      />

      <main className="main" ref={main} tabIndex={-1}>
        {onCheck && <CheckPage ref={heading} />}

        {onMethods && <MethodsPage ref={pageHeading} onBack={leaveMethods} />}

        {onGuide && <GuidePage ref={pageHeading} onBack={leaveMethods} />}

        {!onCheck && view.name === 'landing' && (
          <Landing
            hidden={onCovering}
            timeZone={timeZone}
            onExplore={exploreWeek}
            heading={heading}
            passwordField={passwordField}
            zipName={zip?.name ?? null}
            password={password}
            notice={notice}
            busy={zipBusy}
            busyStep={zipStep}
            reading={reading}
            noticeKey={noticeKey}
            onOpen={() => picker.current?.click()}
            onDemo={() => start({ kind: 'demo', timeZone }, true)}
            onPickZip={() => zipPicker.current?.click()}
            onPassword={setPassword}
            onOpenZip={openZip}
          />
        )}

        {!onCheck && view.name === 'intro' && (
          <Intro hidden={onCovering} heading={heading} facts={introFacts(view.result)!} timeZone={timeZone} onDone={() => setView({ name: 'result', result: view.result, demo: view.demo })} />
        )}

        {!onCheck && view.name === 'result' && (
          <Result hidden={onCovering} heading={heading} result={view.result} demo={view.demo} focusWeek={focusWeek} timeZone={timeZone} onZone={chooseZone} cell={cell} onCell={chooseCell} opened={opened} detail={detail} reveal={{ shown: showText, texts, onChange: chooseShowText }} onOpen={openConversation} onClose={leaveConversation} onClear={clearAndClose} />
        )}

        {!onCheck && view.name === 'error' && (
          <section aria-labelledby="title" hidden={onCovering}>
            <h1 id="title" ref={heading} tabIndex={-1}>
              {ERROR_TITLE}
            </h1>
            <p className="lede" role="alert">
              {view.message}
            </p>
            <button type="button" className="choice primary" onClick={clearAndClose}>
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
        {'. '}
        <a href={METHODS_HASH}>{METHODS_LINK}</a>
      </footer>
    </div>
  )
}
